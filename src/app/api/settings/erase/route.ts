import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, requireUser } from "@/lib/api";

/** Elimina todos os dados de prospecção do usuário (mantém a conta). */
export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = z.object({ confirm: z.literal("EXCLUIR") }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Digite "EXCLUIR" para confirmar');
  for (const t of ["interactions", "search_results", "establishments", "searches", "integrations"] as const) {
    const { error } = await r.supabase.from(t).delete().eq("user_id", r.user.id);
    if (error) return bad(error.message, 500);
  }
  return NextResponse.json({ ok: true });
}
