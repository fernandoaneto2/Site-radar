import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, logActivity, requireUser } from "@/lib/api";
import { encryptJson } from "@/lib/crypto";
import { verifyWhatsApp, WhatsAppError } from "@/lib/messaging/whatsapp";

const Body = z.object({
  phoneNumberId: z.string().regex(/^\d{5,25}$/, "ID do número inválido"),
  accessToken: z.string().min(20).max(1000),
  wabaId: z.string().regex(/^\d*$/).optional(),
});

/** Salva credenciais da WhatsApp Cloud API (criptografadas) depois de validá-las na Meta. */
export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Dados inválidos");
  const creds = { accessToken: parsed.data.accessToken.trim(), phoneNumberId: parsed.data.phoneNumberId, wabaId: parsed.data.wabaId || undefined };
  let info;
  try {
    info = await verifyWhatsApp(creds);
  } catch (e) {
    return bad(e instanceof WhatsAppError ? e.message : "Não foi possível validar as credenciais na Meta", 422);
  }
  const { error } = await r.supabase.from("integrations").upsert(
    {
      user_id: r.user.id,
      provider: "whatsapp",
      status: "connected",
      display: info.display,
      encrypted_credentials: encryptJson(creds),
      meta: { phone_number_id: creds.phoneNumberId, verified_name: info.verifiedName ?? null, quality: info.quality ?? null },
      last_verified_at: new Date().toISOString(),
      last_error: null,
    },
    { onConflict: "user_id,provider" },
  );
  if (error) return bad(error.message, 500);
  await logActivity(r.supabase, r.user.id, "integration.connected", "integration", "whatsapp");
  return NextResponse.json({ ok: true, display: info.display, verifiedName: info.verifiedName });
}
