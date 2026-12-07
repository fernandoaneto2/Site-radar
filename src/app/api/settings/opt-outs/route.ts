import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, requireUser } from "@/lib/api";
import { toE164 } from "@/lib/radar/phone";

export async function GET() {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { data } = await r.supabase.from("opt_outs").select("*").order("created_at", { ascending: false });
  return NextResponse.json({ items: data ?? [] });
}

const Body = z.object({ kind: z.enum(["phone", "email"]), value: z.string().min(3).max(200), reason: z.string().max(200).optional() });

export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Dados inválidos");
  const value = parsed.data.kind === "phone" ? toE164(parsed.data.value) : parsed.data.value.trim().toLowerCase();
  if (!value) return bad("Valor inválido");
  const { error } = await r.supabase.from("opt_outs").upsert({ user_id: r.user.id, kind: parsed.data.kind, value, reason: parsed.data.reason ?? "Registrado manualmente" }, { onConflict: "user_id,kind,value" });
  if (error) return bad(error.message, 500);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("id obrigatório");
  await r.supabase.from("opt_outs").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
