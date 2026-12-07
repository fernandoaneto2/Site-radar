import { NextResponse } from "next/server";
import { bad, requireUser } from "@/lib/api";
import { decryptJson } from "@/lib/crypto";
import { verifyGmail, type GmailCreds } from "@/lib/messaging/gmail";
import { verifyWhatsApp, type WhatsAppCreds } from "@/lib/messaging/whatsapp";

export async function POST(_: Request, { params }: { params: Promise<{ provider: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { provider } = await params;
  const { data: integ } = await r.supabase.from("integrations").select("*").eq("provider", provider).maybeSingle();
  if (!integ) return bad("Integração não conectada", 404);
  try {
    let display: string;
    if (provider === "gmail") display = await verifyGmail(decryptJson<GmailCreds>(integ.encrypted_credentials));
    else display = (await verifyWhatsApp(decryptJson<WhatsAppCreds>(integ.encrypted_credentials))).display;
    await r.supabase.from("integrations").update({ status: "connected", display, last_verified_at: new Date().toISOString(), last_error: null }).eq("id", integ.id);
    return NextResponse.json({ ok: true, display });
  } catch (e) {
    const msg = (e as Error).message;
    await r.supabase.from("integrations").update({ status: "error", last_error: msg, last_verified_at: new Date().toISOString() }).eq("id", integ.id);
    return NextResponse.json({ ok: false, error: msg }, { status: 200 });
  }
}
