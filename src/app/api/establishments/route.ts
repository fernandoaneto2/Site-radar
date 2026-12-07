import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/api";

/** Lista paginada com filtros. `scope=leads` restringe a leads; `search=<id>` restringe a uma pesquisa. */
export async function GET(req: NextRequest) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const q = req.nextUrl.searchParams;
  const page = Math.max(1, Number(q.get("page") ?? 1));
  const size = Math.min(100, Math.max(5, Number(q.get("size") ?? 24)));

  let sel = r.supabase.from("establishments").select(q.get("search") ? "*, search_results!inner(search_id)" : "*", { count: "exact" }).eq("excluded", false);
  if (q.get("search")) sel = sel.eq("search_results.search_id", q.get("search")!);
  if (q.get("scope") === "leads") sel = sel.eq("in_leads", true);
  if (q.get("niche")) sel = sel.eq("niche", q.get("niche")!);
  if (q.get("city")) sel = sel.ilike("city", `%${q.get("city")}%`);
  if (q.get("region")) sel = sel.ilike("neighborhood", `%${q.get("region")}%`);
  const statuses = q.get("status")?.split(",").filter(Boolean);
  if (statuses?.length) sel = sel.in("site_status", statuses);
  const leadStatus = q.get("lead_status")?.split(",").filter(Boolean);
  if (leadStatus?.length) sel = sel.in("lead_status", leadStatus);
  if (q.get("whatsapp") === "1") sel = sel.not("whatsapp_e164", "is", null);
  if (q.get("email") === "1") sel = sel.not("email", "is", null);
  if (q.get("favorite") === "1") sel = sel.eq("favorite", true);
  if (q.get("q")) sel = sel.ilike("name", `%${q.get("q")!.replace(/[%,]/g, " ")}%`);

  const sort = q.get("sort") ?? "relevance";
  if (sort === "confidence") sel = sel.order("confidence", { ascending: false }).order("discovered_at", { ascending: false });
  else if (sort === "date") sel = sel.order("discovered_at", { ascending: false });
  else if (sort === "name") sel = sel.order("name", { ascending: true });
  else {
    // relevância: oportunidade (sem site) com maior confiança, contato disponível e melhor avaliação
    sel = sel.order("relevance_rank", { ascending: false, nullsFirst: false }).order("confidence", { ascending: false });
  }
  const { data, count, error } = await sel.range((page - 1) * size, page * size - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data ?? [], total: count ?? 0, page, size });
}
