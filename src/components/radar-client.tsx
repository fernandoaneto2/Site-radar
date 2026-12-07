"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Crosshair, Radar as RadarIcon, Sparkles } from "lucide-react";
import { api, Button, Card, Input, Label, Progress, Select, useToast } from "./ui";
import { ResultsExplorer } from "./results-explorer";
import { BR_STATES, COUNTRIES, NICHES } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import type { SearchRow } from "@/lib/types";

export function RadarClient({ initialSearches, defaults }: { initialSearches: SearchRow[]; defaults: { maxPerNiche: number } }) {
  const toast = useToast();
  const [form, setForm] = useState({ country: "BR", state: "SP", city: "", neighborhood: "", scope: "city" as "neighborhood" | "city" | "state", perNiche: Math.min(20, defaults.maxPerNiche) });
  const [niches, setNiches] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [searches, setSearches] = useState(initialSearches);
  const [active, setActive] = useState<SearchRow | null>(initialSearches.find((s) => s.status === "running" || s.status === "queued") ?? null);
  const [viewing, setViewing] = useState<string | undefined>(initialSearches[0]?.id);
  const [tick, setTick] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const allSelected = niches.length === NICHES.length;
  const toggleNiche = (id: string) => setNiches((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const nicheCount = niches.length + (custom.trim() ? 1 : 0);
  const estRequests = Math.ceil(form.perNiche / 20) * nicheCount;

  // acompanhamento do andamento (a pesquisa roda em segundo plano no servidor)
  useEffect(() => {
    if (!active || !["running", "queued"].includes(active.status)) return;
    timer.current = setInterval(async () => {
      try {
        const { search } = await api<{ search: SearchRow }>(`/api/radar/searches/${active.id}`);
        setActive(search);
        setSearches((l) => [search, ...l.filter((s) => s.id !== search.id)]);
        setTick((t) => t + 1);
        if (!["running", "queued"].includes(search.status)) {
          clearInterval(timer.current);
          if (search.status === "completed") toast("ok", `Pesquisa concluída: ${search.opportunities} oportunidade(s) identificada(s).`);
          else toast("error", search.error ?? "A pesquisa falhou.");
        }
      } catch {}
    }, 1800);
    return () => clearInterval(timer.current);
  }, [active, toast]);

  const start = useCallback(async () => {
    setBusy(true);
    try {
      const { search } = await api<{ search: SearchRow }>("/api/radar/searches", {
        method: "POST",
        json: { ...form, niches, customNiche: custom.trim() || undefined },
      });
      setActive(search);
      setViewing(search.id);
      setSearches((l) => [search, ...l]);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [form, niches, custom, toast]);

  const running = active && ["running", "queued"].includes(active.status);
  const pct = active && active.found > 0 ? Math.round((active.analyzed / active.found) * 100) : 0;
  const valid = form.city.trim().length >= 2 && nicheCount > 0 && (form.scope !== "neighborhood" || form.neighborhood.trim());

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="flex items-center gap-4">
        <span className="relative grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand">
          <RadarIcon className={cn("h-6 w-6", running && "animate-radar")} />
        </span>
        <div>
          <h1 className="text-2xl font-semibold">Radar</h1>
          <p className="text-sm text-muted">Descubra estabelecimentos, valide a presença digital e encontre oportunidades.</p>
        </div>
      </header>

      <Card className="space-y-6 p-6">
        <section className="grid gap-4 md:grid-cols-4">
          <div><Label>País</Label>
            <Select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></div>
          <div><Label>Estado</Label>
            {form.country === "BR" ? (
              <Select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>{BR_STATES.map((s) => <option key={s}>{s}</option>)}</Select>
            ) : <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />}
          </div>
          <div><Label>Cidade</Label><Input placeholder="Ex.: Campinas" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div><Label>Bairro ou região</Label><Input placeholder="Ex.: Cambuí" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} /></div>
        </section>

        <section>
          <Label>Abrangência da pesquisa</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {([["neighborhood", "Bairro / região", "Somente o bairro informado"], ["city", "Cidade inteira", "Todos os bairros da cidade"], ["state", "Estado inteiro", "Área geográfica ampla"]] as const).map(([v, t, d]) => (
              <button key={v} type="button" onClick={() => setForm({ ...form, scope: v })} className={cn("rounded-lg border p-3 text-left transition-colors", form.scope === v ? "border-brand bg-brand-soft" : "border-border hover:border-zinc-600")}>
                <span className="block text-sm font-medium">{t}</span><span className="text-xs text-muted">{d}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <Label className="mb-0">Nichos comerciais</Label>
            <button className="text-xs font-medium text-brand hover:underline" onClick={() => setNiches(allSelected ? [] : NICHES.map((n) => n.id))}>
              {allSelected ? "Limpar seleção" : "Selecionar todos"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {NICHES.map((n) => {
              const on = niches.includes(n.id);
              return (
                <button key={n.id} type="button" aria-pressed={on} onClick={() => toggleNiche(n.id)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-all", on ? "border-brand bg-brand-soft text-brand" : "border-border text-zinc-400 hover:border-zinc-600 hover:text-white")}>
                  {on && <Check className="h-3.5 w-3.5" />}{n.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 max-w-md"><Label hint="opcional">Nicho personalizado</Label><Input placeholder="Ex.: estúdios de tatuagem, lava-rápidos…" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={80} /></div>
        </section>

        <section className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-5">
          <div className="flex items-end gap-4">
            <div className="w-44">
              <Label hint={`máx. ${defaults.maxPerNiche}`}>Resultados por nicho</Label>
              <Select value={form.perNiche} onChange={(e) => setForm({ ...form, perNiche: Number(e.target.value) })}>
                {[10, 20, 40, 60].filter((n) => n <= defaults.maxPerNiche).map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </div>
            <p className="max-w-xs pb-2 text-xs text-muted">
              ≈ {estRequests} requisição(ões) ao Google Places{nicheCount ? ` e até ${nicheCount * form.perNiche * 2} consultas de validação` : ""}. Limites diários em Configurações.
            </p>
          </div>
          <Button variant="primary" size="lg" disabled={!valid || !!running} loading={busy} onClick={start}>
            <Crosshair className="h-5 w-5" /> Encontrar oportunidades
          </Button>
        </section>
      </Card>

      {active && (
        <Card className="animate-fadeIn space-y-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {running && <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />}
              <h2 className="font-semibold">{running ? "Pesquisa em andamento" : active.status === "completed" ? "Pesquisa concluída" : "Pesquisa encerrada com erro"}</h2>
            </div>
            <span className="text-xs text-muted">{active.phase}</span>
          </div>
          <Progress value={active.status === "completed" ? 100 : pct} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="Encontrados" value={active.found} />
            <Stat label="Analisados" value={active.analyzed} />
            <Stat label="Oportunidades" value={active.opportunities} accent />
            <Stat label="Novos" value={active.new_count} />
            <Stat label="Já conhecidos" value={active.duplicates} />
          </div>
          {active.error && <p className="rounded-lg border border-bad/30 bg-bad/10 p-3 text-sm text-bad" role="alert">{active.error}</p>}
        </Card>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-4 w-4 text-brand" /> Oportunidades</h2>
          <Select className="w-72" value={viewing ?? ""} onChange={(e) => setViewing(e.target.value || undefined)} aria-label="Pesquisa exibida">
            <option value="">Todas as pesquisas</option>
            {searches.map((s) => (
              <option key={s.id} value={s.id}>{formatDate(s.created_at, true)} · {s.params.city} · {s.found} encontrados</option>
            ))}
          </Select>
        </div>
        <ResultsExplorer scope="search" searchId={viewing} refreshKey={tick} emptyHint="Inicie uma pesquisa acima para descobrir estabelecimentos." />
      </section>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-bg p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("text-2xl font-semibold tabular-nums", accent && "text-brand")}>{value}</p>
    </div>
  );
}
