import { SITE_STATUS, LEAD_STATUS, type LeadStatus, type SiteStatus } from "@/lib/constants";
import { Badge } from "./ui";
import { cn } from "@/lib/utils";

export function SiteBadge({ status }: { status: SiteStatus }) {
  const s = SITE_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function LeadBadge({ status }: { status: LeadStatus }) {
  const tone = { novo: "muted", em_analise: "info", contato_preparado: "warn", contatado: "brand", respondeu: "ok", em_negociacao: "ok", convertido: "ok", nao_interessado: "bad" }[status];
  return <Badge tone={tone}>{LEAD_STATUS[status]}</Badge>;
}

export function Confidence({ value, className }: { value: number; className?: string }) {
  const tone = value >= 75 ? "bg-ok" : value >= 45 ? "bg-warn" : "bg-zinc-500";
  const label = value >= 75 ? "Alta" : value >= 45 ? "Média" : "Baixa";
  return (
    <div className={cn("flex items-center gap-2", className)} title={`Confiança da análise: ${value}%`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs text-muted">{label} · {value}%</span>
    </div>
  );
}
