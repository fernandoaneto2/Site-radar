"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AtSign, ChevronLeft, ChevronRight, LayoutGrid, List, MapPin, MessageCircle, Mail, Search, Star, Globe, Phone, Radar as RadarIcon } from "lucide-react";
import { api, Badge, Button, Card, Empty, Input, Select, Spinner } from "./ui";
import { Confidence, LeadBadge, SiteBadge } from "./status";
import { DetailPanel } from "./detail-panel";
import { LEAD_STATUS, NICHES, SITE_STATUS, type SiteStatus } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import type { Establishment } from "@/lib/types";

interface Props {
  scope: "search" | "leads";
  searchId?: string;
  refreshKey?: number;
  emptyHint?: string;
}

const SORTS = [
  ["relevance", "Relevância"],
  ["confidence", "Confiança da validação"],
  ["date", "Data de descoberta"],
  ["name", "Nome (A–Z)"],
] as const;

export function ResultsExplorer({ scope, searchId, refreshKey = 0, emptyHint }: Props) {
  const [view, setView] = useState<"cards" | "list">("cards");
  const [items, setItems] = useState<Establishment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({ q: "", niche: "", city: "", region: "", status: [] as SiteStatus[], lead_status: "", whatsapp: false, email: false, favorite: false, sort: "relevance" });
  const size = 24;
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const my = ++reqId.current;
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), size: String(size), sort: f.sort, scope });
    if (searchId) p.set("search", searchId);
    if (f.q) p.set("q", f.q);
    if (f.niche) p.set("niche", f.niche);
    if (f.city) p.set("city", f.city);
    if (f.region) p.set("region", f.region);
    if (f.status.length) p.set("status", f.status.join(","));
    if (f.lead_status) p.set("lead_status", f.lead_status);
    if (f.whatsapp) p.set("whatsapp", "1");
    if (f.email) p.set("email", "1");
    if (f.favorite) p.set("favorite", "1");
    try {
      const r = await api<{ items: Establishment[]; total: number }>(`/api/establishments?${p}`);
      if (my === reqId.current) {
        setItems(r.items);
        setTotal(r.total);
        setError(null);
      }
    } catch (e) {
      if (my === reqId.current) setError((e as Error).message);
    } finally {
      if (my === reqId.current) setLoading(false);
    }
  }, [f, page, scope, searchId]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, refreshKey]);
  useEffect(() => setPage(1), [f, searchId]);

  const toggleStatus = (s: SiteStatus) => setF((o) => ({ ...o, status: o.status.includes(s) ? o.status.filter((x) => x !== s) : [...o.status, s] }));
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-500" />
            <Input className="pl-9" placeholder="Buscar por nome…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          </div>
          <Select className="w-44" value={f.niche} onChange={(e) => setF({ ...f, niche: e.target.value })} aria-label="Nicho">
            <option value="">Todos os nichos</option>
            {NICHES.map((n) => <option key={n.id} value={n.label}>{n.label}</option>)}
          </Select>
          <Input className="w-36" placeholder="Cidade" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          <Input className="w-36" placeholder="Bairro / região" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} />
          {scope === "leads" && (
            <Select className="w-44" value={f.lead_status} onChange={(e) => setF({ ...f, lead_status: e.target.value })} aria-label="Status do lead">
              <option value="">Todos os status</option>
              {Object.entries(LEAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["confirmed_no_site", "possibly_no_site", "has_site", "unverifiable"] as SiteStatus[]).map((s) => (
            <Chip key={s} active={f.status.includes(s)} onClick={() => toggleStatus(s)}>{SITE_STATUS[s].label}</Chip>
          ))}
          <span className="mx-1 h-5 w-px bg-border" />
          <Chip active={f.whatsapp} onClick={() => setF({ ...f, whatsapp: !f.whatsapp })}><MessageCircle className="h-3 w-3" /> Com WhatsApp</Chip>
          <Chip active={f.email} onClick={() => setF({ ...f, email: !f.email })}><Mail className="h-3 w-3" /> Com e-mail</Chip>
          <Chip active={f.favorite} onClick={() => setF({ ...f, favorite: !f.favorite })}><Star className="h-3 w-3" /> Favoritos</Chip>
          <div className="ml-auto flex items-center gap-2">
            <Select className="h-9 w-52" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} aria-label="Ordenar por">
              {SORTS.map(([k, v]) => <option key={k} value={k}>Ordenar: {v}</option>)}
            </Select>
            <div className="flex rounded-lg border border-border p-0.5">
              {([["cards", LayoutGrid], ["list", List]] as const).map(([k, Icon]) => (
                <button key={k} onClick={() => setView(k)} aria-label={k === "cards" ? "Cards" : "Lista"} className={cn("rounded-md p-1.5", view === k ? "bg-brand-soft text-brand" : "text-zinc-500 hover:text-white")}>
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted">
        <span>{loading ? <Spinner className="inline" /> : `${total} estabelecimento${total === 1 ? "" : "s"}`}</span>
      </div>

      {error ? (
        <p className="rounded-lg border border-bad/30 bg-bad/10 p-4 text-sm text-bad" role="alert">Não foi possível carregar os resultados: {error}</p>
      ) : !loading && items.length === 0 ? (
        <Empty icon={<RadarIcon className="h-10 w-10" />} title="Nenhum estabelecimento encontrado">{emptyHint ?? "Ajuste os filtros ou inicie uma nova pesquisa."}</Empty>
      ) : view === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {items.map((e, i) => (
            <button key={e.id} onClick={() => setSelected(e.id)} style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }} className="animate-fadeIn text-left">
              <Card className="h-full space-y-3 p-4 transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-[0_8px_30px_-12px_rgba(255,106,26,.35)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{e.name}</h3>
                    <p className="truncate text-xs text-muted">{e.niche}</p>
                  </div>
                  {e.favorite && <Star className="h-4 w-4 shrink-0 fill-brand text-brand" />}
                </div>
                <div className="flex flex-wrap gap-1.5"><SiteBadge status={e.site_status} />{e.in_leads && <LeadBadge status={e.lead_status} />}</div>
                <Confidence value={e.confidence} />
                <div className="space-y-1.5 text-sm text-zinc-300">
                  <p className="flex gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" /><span className="line-clamp-2">{e.address ?? "—"}</span></p>
                  <p className="flex gap-2"><Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />{e.phone ?? "—"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3 text-xs">
                  {e.whatsapp_e164 && <Badge tone="ok"><MessageCircle className="h-3 w-3" />WhatsApp</Badge>}
                  {e.email && <Badge tone="info"><Mail className="h-3 w-3" />E-mail</Badge>}
                  {e.instagram && <Badge><AtSign className="h-3 w-3" />Instagram</Badge>}
                  {e.facebook && <Badge>Facebook</Badge>}
                  {e.detected_site && <Badge tone="info"><Globe className="h-3 w-3" />Site</Badge>}
                  <span className="ml-auto text-zinc-500">{formatDate(e.verified_at)}</span>
                </div>
              </Card>
            </button>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
              <tr>{["Estabelecimento", "Nicho", "Cidade", "Telefone", "Canais", "Situação do site", "Confiança", "Verificado"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id} onClick={() => setSelected(e.id)} className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-elevated">
                  <td className="px-4 py-3 font-medium">{e.favorite && <Star className="mr-1 inline h-3 w-3 fill-brand text-brand" />}{e.name}</td>
                  <td className="px-4 py-3 text-muted">{e.niche}</td>
                  <td className="px-4 py-3 text-muted">{e.city}{e.neighborhood ? ` · ${e.neighborhood}` : ""}</td>
                  <td className="px-4 py-3 text-muted">{e.phone ?? "—"}</td>
                  <td className="px-4 py-3"><span className="flex gap-1.5">{e.whatsapp_e164 && <MessageCircle className="h-4 w-4 text-ok" />}{e.email && <Mail className="h-4 w-4 text-info" />}{e.instagram && <AtSign className="h-4 w-4 text-zinc-400" />}</span></td>
                  <td className="px-4 py-3"><SiteBadge status={e.site_status} /></td>
                  <td className="px-4 py-3"><Confidence value={e.confidence} /></td>
                  <td className="px-4 py-3 text-muted">{formatDate(e.verified_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /> Anterior</Button>
          <span className="text-sm text-muted">Página {page} de {pages}</span>
          <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Próxima <ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}

      <DetailPanel id={selected} onClose={() => setSelected(null)} onChanged={load} />
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors", active ? "border-brand bg-brand-soft text-brand" : "border-border text-zinc-400 hover:border-zinc-600 hover:text-white")}>
      {children}
    </button>
  );
}
