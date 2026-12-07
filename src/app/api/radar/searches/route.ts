import { NextResponse, after } from "next/server";
import { z } from "zod";
import { bad, getSettings, logActivity, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { runSearch } from "@/lib/radar/pipeline";
import { NICHES } from "@/lib/constants";

export const maxDuration = 300;

const Body = z.object({
  country: z.string().min(2).max(3),
  state: z.string().max(60).default(""),
  city: z.string().min(2).max(80),
  neighborhood: z.string().max(80).default(""),
  scope: z.enum(["neighborhood", "city", "state"]),
  niches: z.array(z.string().max(80)).min(1).max(30),
  customNiche: z.string().max(80).optional(),
  perNiche: z.number().int().min(1).max(60).default(20),
});

export async function GET() {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const { data } = await r.supabase.from("searches").select("*").order("created_at", { ascending: false }).limit(15);
  return NextResponse.json({ searches: data ?? [] });
}

export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Parâmetros inválidos: " + parsed.error.issues.map((i) => i.path.join(".")).join(", "));
  const b = parsed.data;

  if (!process.env.GOOGLE_PLACES_API_KEY) return bad("GOOGLE_PLACES_API_KEY não configurada no servidor.", 503);

  const niches = [
    ...b.niches.map((id) => NICHES.find((n) => n.id === id)).filter(Boolean).map((n) => ({ id: n!.id, label: n!.label, query: n!.query })),
    ...(b.customNiche?.trim() ? [{ id: "custom", label: b.customNiche.trim(), query: b.customNiche.trim() }] : []),
  ];
  if (!niches.length) return bad("Selecione ao menos um nicho.");
  if (b.scope === "neighborhood" && !b.neighborhood.trim()) return bad("Informe o bairro ou escolha uma área mais ampla.");

  const settings = await getSettings(r.supabase, r.user.id);
  const params = { ...b, niches, perNiche: Math.min(b.perNiche, settings.max_results_per_niche) };

  const { data: search, error } = await r.supabase
    .from("searches")
    .insert({ user_id: r.user.id, params, status: "queued", phase: "Na fila" })
    .select("*")
    .single();
  if (error || !search) return bad(error?.message ?? "Erro ao criar pesquisa", 500);

  await logActivity(r.supabase, r.user.id, "search.created", "search", search.id, { city: b.city, niches: niches.map((n) => n.label) });
  // Processamento assíncrono: a resposta volta já; o trabalho segue depois e grava progresso em `searches`.
  after(() => runSearch(createAdminClient(), search.id, r.user.id));
  return NextResponse.json({ search }, { status: 202 });
}
