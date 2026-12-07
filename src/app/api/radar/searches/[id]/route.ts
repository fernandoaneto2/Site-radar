import { NextResponse } from "next/server";
import { bad, requireUser } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { id } = await params;
  const { data } = await r.supabase.from("searches").select("*").eq("id", id).maybeSingle();
  if (!data) return bad("Pesquisa não encontrada", 404);
  // trabalho em segundo plano interrompido (reinício do servidor/timeout): não deixar "rodando" para sempre
  if ((data.status === "running" || data.status === "queued") && Date.now() - new Date(data.created_at).getTime() > 20 * 60_000) {
    const { data: fixed } = await r.supabase
      .from("searches")
      .update({ status: "failed", error: "A pesquisa foi interrompida antes de terminar. Os resultados já encontrados foram mantidos.", finished_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    return NextResponse.json({ search: fixed });
  }
  return NextResponse.json({ search: data });
}
