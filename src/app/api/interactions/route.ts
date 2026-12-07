import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/api";

/** Histórico geral de contatos (com dados do estabelecimento). */
export async function GET(req: NextRequest) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const q = req.nextUrl.searchParams;
  const page = Math.max(1, Number(q.get("page") ?? 1));
  const size = 30;
  let sel = r.supabase.from("interactions").select("*, establishments(id,name,niche,city)", { count: "exact" }).in("kind", ["whatsapp", "email"]);
  if (q.get("kind")) sel = sel.eq("kind", q.get("kind")!);
  if (q.get("direction")) sel = sel.eq("direction", q.get("direction")!);
  if (q.get("status")) sel = sel.eq("status", q.get("status")!);
  const { data, count, error } = await sel.order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data ?? [], total: count ?? 0, page, size });
}
