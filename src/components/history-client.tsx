"use client";
import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Mail, MessageCircle } from "lucide-react";
import { api, Badge, Button, Card, Empty, Select, Spinner } from "./ui";
import { DetailPanel } from "./detail-panel";
import { formatDate } from "@/lib/utils";

const ST: Record<string, [string, string]> = { sent: ["enviado", "muted"], delivered: ["entregue", "info"], read: ["lido", "ok"], failed: ["falhou", "bad"], received: ["recebido", "ok"], recorded: ["registrado", "muted"] };

export function HistoryClient({ provider }: { provider?: "whatsapp" | "email" }) {
  const [kind, setKind] = useState<string>(provider ?? "");
  const [direction, setDirection] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: any[]; total: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = () => {
    const p = new URLSearchParams({ page: String(page) });
    if (kind) p.set("kind", kind);
    if (direction) p.set("direction", direction);
    api<{ items: any[]; total: number }>(`/api/interactions?${p}`).then(setData);
  };
  useEffect(load, [kind, direction, page]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {!provider && (
          <Select className="w-44" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }} aria-label="Canal">
            <option value="">Todos os canais</option><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option>
          </Select>
        )}
        <Select className="w-44" value={direction} onChange={(e) => { setDirection(e.target.value); setPage(1); }} aria-label="Direção">
          <option value="">Enviadas e recebidas</option><option value="out">Enviadas</option><option value="in">Recebidas</option>
        </Select>
      </div>
      {!data ? <div className="p-10 text-center"><Spinner className="mx-auto h-6 w-6" /></div> : data.items.length === 0 ? (
        <Empty title="Nenhum contato registrado">As mensagens enviadas pela plataforma aparecerão aqui.</Empty>
      ) : (
        <Card className="divide-y divide-border">
          {data.items.map((i) => {
            const [label, tone] = ST[i.status] ?? ST.recorded;
            return (
              <button key={i.id} onClick={() => setOpen(i.establishments?.id ?? i.establishment_id)} className="flex w-full items-start gap-4 p-4 text-left transition-colors hover:bg-elevated">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-elevated text-zinc-300">{i.kind === "email" ? <Mail className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{i.establishments?.name ?? "—"}</span>
                    <Badge tone={tone}>{label}</Badge>
                    <span className="flex items-center gap-1 text-xs text-muted">{i.direction === "in" ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}{i.direction === "in" ? "recebida" : "enviada"} · {i.to_address}</span>
                  </div>
                  {i.subject && <p className="mt-0.5 text-sm text-zinc-300">{i.subject}</p>}
                  <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-sm text-muted">{i.body}</p>
                  {i.error && <p className="mt-1 text-xs text-bad">{i.error}</p>}
                </div>
                <span className="shrink-0 text-xs text-muted">{formatDate(i.created_at, true)}</span>
              </button>
            );
          })}
        </Card>
      )}
      {data && data.total > 30 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
          <span className="text-sm text-muted">Página {page} de {Math.ceil(data.total / 30)}</span>
          <Button size="sm" variant="ghost" disabled={page * 30 >= data.total} onClick={() => setPage(page + 1)}>Próxima</Button>
        </div>
      )}
      <DetailPanel id={open} onClose={() => setOpen(null)} onChanged={load} />
    </div>
  );
}
