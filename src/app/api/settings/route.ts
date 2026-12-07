import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, getSettings, requireUser } from "@/lib/api";

const Body = z.object({
  sender_name: z.string().max(100),
  sender_company: z.string().max(100),
  whatsapp_template_name: z.string().max(100).regex(/^[a-z0-9_]*$/, "Nome do template: letras minúsculas, números e _"),
  whatsapp_template_lang: z.string().max(10),
  whatsapp_template_params: z.number().int().min(1).max(2),
  whatsapp_body_template: z.string().max(3000),
  email_subject_template: z.string().max(300),
  email_body_template: z.string().max(5000),
  optout_footer: z.string().max(300),
  max_places_requests_per_day: z.number().int().min(1).max(5000),
  max_search_queries_per_day: z.number().int().min(1).max(5000),
  max_results_per_niche: z.number().int().min(1).max(60),
  revalidate_after_days: z.number().int().min(1).max(365),
});

export async function GET() {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const settings = await getSettings(r.supabase, r.user.id);
  const today = new Date().toISOString().slice(0, 10);
  const { data: usage } = await r.supabase.from("api_usage").select("provider,count").eq("day", today);
  return NextResponse.json({ settings, usage: Object.fromEntries((usage ?? []).map((u) => [u.provider, u.count])) });
}

export async function PUT(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Dados inválidos");
  const { data, error } = await r.supabase.from("user_settings").upsert({ user_id: r.user.id, ...parsed.data, updated_at: new Date().toISOString() }).select("*").single();
  if (error) return bad(error.message, 500);
  return NextResponse.json({ settings: data });
}
