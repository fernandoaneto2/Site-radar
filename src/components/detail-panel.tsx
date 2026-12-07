"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Clock, ExternalLink, Globe, AtSign, Share2, Mail, MapPin, MessageCircle, Phone, Plus, Star, Trash2, UserPlus } from "lucide-react";
import { api, Badge, Button, CloseButton, Select, Sheet, Textarea, useToast } from "./ui";
import { Confidence, LeadBadge, SiteBadge } from "./status";
import { MessageDialog } from "./message-dialog";
import { LEAD_STATUS, type LeadStatus } from "@/lib/constants";
import { formatPhone } from "@/lib/radar/phone";
import { formatDate } from "@/lib/utils";
import type { Establishment, Interaction } from "@/lib/types";

const KIND_LABEL: Record<string, string> = { whatsapp: "WhatsApp", email: "E-mail", note: "Observação", status_change: "Status", call_note: "Registro" };
const STATUS_LABEL: Record<string, string> = { recorded: "registrado", sent: "enviado", delivered: "entregue", read: "lido", failed: "falhou", received: "recebido" };

export function DetailPanel({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [est, setEst] = useState<Establishment | null>(null);
  const [history, setHistory] = useState<Interaction[]>([]);
  const [notes, setNotes] = useState("");
  const [note, setNote] = useState("");
  const [compose, setCompose] = useState<"whatsapp" | "email" | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [a, b] = await Promise.all([api<{ item: Establishment }>(`/api/establishments/${id}`), api<{ items: Interaction[] }>(`/api/establishments/${id}/interactions`)]);
    setEst(a.item);
    setNotes(a.item.notes);
    setHistory(b.items);
  }, [id]);

  useEffect(() => {
    setEst(null);
    setHistory([]);
    load().catch((e) => toast("error", e.message));
  }, [load, toast]);

  async function patch(p: Record<string, unknown>, msg?: string) {
    try {
      const r = await api<{ item: Establishment }>(`/api/establishments/${id}`, { method: "PATCH", json: p });
      setEst(r.item);
      if (msg) toast("ok", msg);
      onChanged();
      api<{ items: Interaction[] }>(`/api/establishments/${id}/interactions`).then((h) => setHistory(h.items));
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function addNote(direction: "internal" | "in") {
    if (!note.trim()) return;
    try {
      await api(`/api/establishments/${id}/interactions`, { method: "POST", json: { kind: "note", direction, body: note } });
      setNote("");
      await load();
      onChanged();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function remove(hard: boolean) {
    if (hard && !confirm("Excluir DEFINITIVAMENTE este registro e seu histórico? Ele poderá reaparecer em novas pesquisas.")) return;
    await api(`/api/establishments/${id}${hard ? "?hard=1" : ""}`, { method: "DELETE" });
    toast("ok", hard ? "Registro excluído definitivamente." : "Oportunidade removida da lista.");
    onChanged();
    onClose();
  }

  const e = est;
  return (
    <>
      <Sheet open={!!id} onClose={onClose} label="Detalhes do estabelecimento">
        {!e ? (
          <div className="p-8 text-sm text-muted">Carregando…</div>
        ) : (
          <div className="space-y-6 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold">{e.name}</h2>
                <p className="mt-1 text-sm text-muted">{e.niche}{e.rating ? ` · ★ ${e.rating} (${e.rating_count})` : ""}</p>
                <div className="mt-3 flex flex-wrap gap-2"><SiteBadge status={e.site_status} />{e.in_leads && <LeadBadge status={e.lead_status} />}</div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" aria-label="Favorito" onClick={() => patch({ favorite: !e.favorite })}>
                  <Star className={`h-4 w-4 ${e.favorite ? "fill-brand text-brand" : ""}`} />
                </Button>
                <CloseButton onClick={onClose} />
              </div>
            </div>

            {/* Abordagem */}
            <div className="grid grid-cols-2 gap-3">
              <Button variant="primary" size="lg" onClick={() => setCompose("whatsapp")} disabled={!e.phone_e164}>
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </Button>
              <Button variant="outline" size="lg" onClick={() => setCompose("email")}>
                <Mail className="h-4 w-4" /> E-mail
              </Button>
            </div>
            {!e.in_leads && (
              <Button variant="secondary" className="w-full" onClick={() => patch({ in_leads: true, lead_status: "em_analise" }, "Adicionado aos Leads.")}>
                <UserPlus className="h-4 w-4" /> Adicionar aos Leads
              </Button>
            )}

            {/* Contato */}
            <section className="space-y-2.5 rounded-xl border border-border bg-surface p-4 text-sm">
              <Row icon={<MapPin className="h-4 w-4" />}>{e.address ?? "Endereço não disponível"}</Row>
              <Row icon={<Phone className="h-4 w-4" />}>{e.phone ? e.phone : "Telefone não disponível"}</Row>
              <Row icon={<MessageCircle className="h-4 w-4" />}>
                {e.whatsapp_e164 ? <>{formatPhone(e.whatsapp_e164)} <Badge tone="ok">celular — provável WhatsApp</Badge></> : <span className="text-muted">Sem número de celular identificado</span>}
              </Row>
              <Row icon={<Mail className="h-4 w-4" />}>{e.email ?? <span className="text-muted">E-mail não encontrado publicamente</span>}</Row>
              {e.instagram && <Row icon={<AtSign className="h-4 w-4" />}><Ext href={e.instagram}>{e.instagram.replace(/^https?:\/\/(www\.)?/, "")}</Ext></Row>}
              {e.facebook && <Row icon={<Share2 className="h-4 w-4" />}><Ext href={e.facebook}>{e.facebook.replace(/^https?:\/\/(www\.)?/, "")}</Ext></Row>}
              {e.detected_site && <Row icon={<Globe className="h-4 w-4" />}><Ext href={e.detected_site}>{e.detected_site}</Ext></Row>}
              {e.maps_url && <Row icon={<ExternalLink className="h-4 w-4" />}><Ext href={e.maps_url}>Abrir no Google Maps</Ext></Row>}
            </section>

            {/* Validação */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Validação da presença digital</h3>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Confidence value={e.confidence} />
                <span className="flex items-center gap-1 text-xs text-muted"><Clock className="h-3 w-3" /> Verificado em {formatDate(e.verified_at, true)}</span>
              </div>
              {e.site_status !== "confirmed_no_site" && e.site_status !== "has_site" && (
                <p className="rounded-lg border border-border bg-surface p-3 text-xs text-muted">Esta análise não é conclusiva. Trate como indício, não como certeza, e confirme manualmente antes de afirmar algo ao contato.</p>
              )}
              <ul className="space-y-2">
                {e.evidence.map((ev, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${ev.supports === "has_site" ? "bg-info" : ev.supports === "no_site" ? "bg-ok" : "bg-zinc-600"}`} />
                    <span className="text-zinc-300">{ev.text}{ev.url && ev.kind !== "info" ? <> <Ext href={ev.url} className="text-xs"><ArrowUpRight className="inline h-3 w-3" /></Ext></> : null}</span>
                  </li>
                ))}
              </ul>
              {e.sources.length > 0 && (
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer select-none">Fontes consultadas ({e.sources.length})</summary>
                  <ul className="mt-2 space-y-1 pl-4">
                    {e.sources.map((s, i) => <li key={i} className="list-disc">{s.url ? <Ext href={s.url}>{s.label}</Ext> : s.label}</li>)}
                  </ul>
                </details>
              )}
            </section>

            {/* Gestão */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Acompanhamento</h3>
              <Select value={e.lead_status} onChange={(ev) => patch({ lead_status: ev.target.value as LeadStatus }, "Status atualizado.")}>
                {Object.entries(LEAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Textarea rows={3} placeholder="Observações sobre este estabelecimento…" value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== e.notes && patch({ notes })} />
              <div className="flex gap-2">
                <Textarea rows={2} placeholder="Registrar interação (ex.: ligou de volta, pediu orçamento)…" value={note} onChange={(ev) => setNote(ev.target.value)} />
                <div className="flex flex-col gap-2">
                  <Button size="sm" onClick={() => addNote("internal")}><Plus className="h-3.5 w-3.5" /> Nota</Button>
                  <Button size="sm" variant="ghost" onClick={() => addNote("in")} title="Registra como resposta recebida e marca o lead como 'Respondeu'">Resposta</Button>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Histórico</h3>
              {history.length === 0 && <p className="text-sm text-muted">Nenhuma interação registrada.</p>}
              <ol className="space-y-3 border-l border-border pl-4">
                {history.map((h) => (
                  <li key={h.id} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-zinc-600" />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <b className="text-zinc-300">{KIND_LABEL[h.kind]}</b>
                      {h.direction === "in" && <Badge tone="ok">recebida</Badge>}
                      {(h.kind === "whatsapp" || h.kind === "email") && <Badge tone={h.status === "failed" ? "bad" : "muted"}>{STATUS_LABEL[h.status]}</Badge>}
                      <span>{formatDate(h.created_at, true)}</span>
                    </div>
                    {h.subject && <p className="mt-0.5 font-medium text-zinc-200">{h.subject}</p>}
                    {h.body && <p className="mt-0.5 whitespace-pre-wrap text-zinc-300">{h.body}</p>}
                    {h.error && <p className="mt-0.5 text-bad">{h.error}</p>}
                  </li>
                ))}
              </ol>
            </section>

            <section className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant="danger" size="sm" onClick={() => remove(false)}><Trash2 className="h-3.5 w-3.5" /> Excluir oportunidade</Button>
              <Button variant="ghost" size="sm" onClick={() => remove(true)}>Excluir definitivamente (LGPD)</Button>
            </section>
          </div>
        )}
      </Sheet>
      {compose && e && <MessageDialog est={e} channel={compose} onClose={() => setCompose(null)} onDone={() => { load(); onChanged(); }} />}
    </>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return <div className="flex items-start gap-3"><span className="mt-0.5 text-zinc-500">{icon}</span><span className="min-w-0 break-words text-zinc-200">{children}</span></div>;
}
function Ext({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`text-brand hover:underline ${className ?? ""}`}>{children}</a>;
}
