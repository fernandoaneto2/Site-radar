import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, logActivity, requireUser } from "@/lib/api";
import { LEAD_STATUS } from "@/lib/constants";

const Patch = z.object({
  lead_status: z.enum(Object.keys(LEAD_STATUS) as [string, ...string[]]).optional(),
  favorite: z.boolean().optional(),
  in_leads: z.boolean().optional(),
  excluded: z.boolean().optional(),
  notes: z.string().max(5000).optional(),
  email: z.string().email().max(200).nullable().optional(),
  whatsapp_e164: z.string().regex(/^\+\d{8,15}$/).nullable().optional(),
});

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const { data } = await r.supabase.from("establishments").select("*").eq("id", id).maybeSingle();
  if (!data) return bad("Não encontrado", 404);
  return NextResponse.json({ item: data });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Dados inválidos");
  const patch: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
  // qualquer progresso de status já coloca o estabelecimento na área de Leads
  if (parsed.data.lead_status && parsed.data.lead_status !== "novo") patch.in_leads = true;

  const { data: before } = await r.supabase.from("establishments").select("lead_status, name").eq("id", id).maybeSingle();
  if (!before) return bad("Não encontrado", 404);
  const { data, error } = await r.supabase.from("establishments").update(patch).eq("id", id).select("*").single();
  if (error) return bad(error.message, 500);

  if (parsed.data.lead_status && parsed.data.lead_status !== before.lead_status) {
    await r.supabase.from("interactions").insert({
      user_id: r.user.id,
      establishment_id: id,
      kind: "status_change",
      direction: "internal",
      body: `${LEAD_STATUS[before.lead_status as keyof typeof LEAD_STATUS]} → ${LEAD_STATUS[parsed.data.lead_status as keyof typeof LEAD_STATUS]}`,
    });
  }
  if (parsed.data.excluded) await logActivity(r.supabase, r.user.id, "lead.excluded", "establishment", id);
  return NextResponse.json({ item: data });
}

/** Exclusão definitiva (direito de eliminação — LGPD). O place_id não volta a ser sugerido apenas se mantido como `excluded`. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const hard = new URL(req.url).searchParams.get("hard") === "1";
  if (hard) {
    const { error } = await r.supabase.from("establishments").delete().eq("id", id);
    if (error) return bad(error.message, 500);
    await logActivity(r.supabase, r.user.id, "lead.deleted", "establishment", id);
  } else {
    // exclusão "suave": some das listas, mas mantém o place_id para não reaparecer em novas pesquisas
    const { error } = await r.supabase.from("establishments").update({ excluded: true, in_leads: false }).eq("id", id);
    if (error) return bad(error.message, 500);
    await logActivity(r.supabase, r.user.id, "lead.excluded", "establishment", id);
  }
  return NextResponse.json({ ok: true });
}
