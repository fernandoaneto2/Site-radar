import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, requireUser } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const { data } = await r.supabase.from("interactions").select("*").eq("establishment_id", id).order("created_at", { ascending: false }).limit(200);
  return NextResponse.json({ items: data ?? [] });
}

const Body = z.object({
  kind: z.enum(["note", "call_note", "whatsapp", "email"]).default("note"),
  direction: z.enum(["out", "in", "internal"]).default("internal"),
  body: z.string().min(1).max(5000),
});

/** Registro manual de interação (observação, resposta recebida fora da plataforma, etc.). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Dados inválidos");
  const { data, error } = await r.supabase
    .from("interactions")
    .insert({ user_id: r.user.id, establishment_id: id, kind: parsed.data.kind, direction: parsed.data.direction, body: parsed.data.body, status: parsed.data.direction === "in" ? "received" : "recorded" })
    .select("*")
    .single();
  if (error) return bad(error.message, 500);
  if (parsed.data.direction === "in") {
    await r.supabase.from("establishments").update({ lead_status: "respondeu", in_leads: true }).eq("id", id).in("lead_status", ["novo", "em_analise", "contato_preparado", "contatado"]);
  }
  return NextResponse.json({ item: data });
}
