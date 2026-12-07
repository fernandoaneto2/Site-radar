import { BarChart3, CheckCircle2, Handshake, Hourglass, MessageSquareReply, Radar, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import { GroupedBars, PeriodChart, type Row } from "@/components/charts";

export const dynamic = "force-dynamic";

function group(rows: any[], key: (r: any) => string | null | undefined): Row[] {
  const m = new Map<string, Row>();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    const o = m.get(k) ?? { name: k, found: 0, opportunities: 0, contacted: 0 };
    o.found++;
    if (r.site_status === "confirmed_no_site" || r.site_status === "possibly_no_site") o.opportunities++;
    if (["contatado", "respondeu", "em_negociacao", "convertido"].includes(r.lead_status)) o.contacted++;
    m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.found - a.found).slice(0, 10);
}

export default async function Dashboard() {
  const supabase = await createClient();
  const since = new Date(Date.now() - 29 * 86400_000);
  since.setHours(0, 0, 0, 0);

  const [{ data: est }, { data: msgs }] = await Promise.all([
    supabase.from("establishments").select("niche,city,neighborhood,site_status,lead_status,discovered_at").eq("excluded", false).limit(20000),
    supabase.from("interactions").select("kind,direction,status,created_at").in("kind", ["whatsapp", "email"]).limit(20000),
  ]);
  const rows = est ?? [];
  const m = msgs ?? [];
  const sent = m.filter((x) => x.direction === "out" && x.status !== "failed");
  const replies = m.filter((x) => x.direction === "in");
  const count = (f: (r: any) => boolean) => rows.filter(f).length;

  const kpis = [
    { label: "Estabelecimentos encontrados", value: rows.length, icon: Radar },
    { label: "Sem site confirmado", value: count((r) => r.site_status === "confirmed_no_site"), icon: CheckCircle2, accent: true },
    { label: "Aguardando contato", value: count((r) => ["confirmed_no_site", "possibly_no_site"].includes(r.site_status) && ["novo", "em_analise", "contato_preparado"].includes(r.lead_status)), icon: Hourglass },
    { label: "Mensagens enviadas", value: sent.length, icon: Send },
    { label: "Respostas recebidas", value: replies.length, icon: MessageSquareReply },
    { label: "Negociações em andamento", value: count((r) => r.lead_status === "em_negociacao"), icon: Handshake },
    { label: "Clientes convertidos", value: count((r) => r.lead_status === "convertido"), icon: BarChart3, accent: true },
  ];

  const days: Record<string, { day: string; found: number; sent: number }> = {};
  for (let i = 0; i < 30; i++) {
    const d = new Date(since.getTime() + i * 86400_000);
    const k = d.toISOString().slice(0, 10);
    days[k] = { day: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), found: 0, sent: 0 };
  }
  rows.forEach((r) => days[r.discovered_at.slice(0, 10)] && days[r.discovered_at.slice(0, 10)].found++);
  sent.forEach((r) => days[r.created_at.slice(0, 10)] && days[r.created_at.slice(0, 10)].sent++);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted">Visão geral da sua prospecção.</p>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Card key={label} className="animate-fadeIn p-5">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs">{label}</span>
              <Icon className={`h-4 w-4 ${accent ? "text-brand" : ""}`} />
            </div>
            <p className={`mt-3 text-3xl font-semibold tabular-nums ${accent ? "text-brand" : ""}`}>{value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="mb-1 font-semibold">Período — últimos 30 dias</h2>
        <p className="mb-4 text-xs text-muted">Estabelecimentos descobertos e mensagens enviadas por dia.</p>
        <PeriodChart data={Object.values(days)} />
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Desempenho por nicho</h2>
          <GroupedBars data={group(rows, (r) => r.niche)} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Desempenho por região</h2>
          <GroupedBars data={group(rows, (r) => (r.neighborhood ? `${r.neighborhood} · ${r.city ?? ""}` : r.city))} />
        </Card>
      </div>
    </div>
  );
}
