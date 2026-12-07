import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api";

/** Portabilidade de dados (LGPD): exporta tudo o que o usuário tem na plataforma, exceto credenciais. */
export async function GET() {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const tables = ["user_settings", "searches", "establishments", "interactions", "opt_outs", "activity_log"] as const;
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), user: { id: r.user.id, email: r.user.email } };
  for (const t of tables) out[t] = (await r.supabase.from(t).select("*").limit(50000)).data ?? [];
  const { data: integ } = await r.supabase.from("integrations").select("provider,status,display,last_verified_at,created_at");
  out.integrations = integ ?? [];
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="radar-dados-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
