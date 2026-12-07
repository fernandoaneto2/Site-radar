import { NextResponse } from "next/server";
import { bad, logActivity, requireUser } from "@/lib/api";

export async function DELETE(_: Request, { params }: { params: Promise<{ provider: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { provider } = await params;
  if (!["whatsapp", "gmail"].includes(provider)) return bad("Provedor inválido", 404);
  const { error } = await r.supabase.from("integrations").delete().eq("provider", provider);
  if (error) return bad(error.message, 500);
  await logActivity(r.supabase, r.user.id, "integration.disconnected", "integration", provider);
  return NextResponse.json({ ok: true });
}
