"use client";
import { useEffect, useState } from "react";
import { Download, ShieldAlert, Trash2 } from "lucide-react";
import { api, Button, Card, Input, Label, Select, Spinner, Textarea, useToast } from "./ui";
import type { UserSettings } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function SettingsClient({ defaults }: { defaults: { wa: string; subject: string; body: string } }) {
  const toast = useToast();
  const [s, setS] = useState<UserSettings | null>(null);
  const [usage, setUsage] = useState<Record<string, number>>({});
  const [optouts, setOptouts] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [oo, setOo] = useState({ kind: "phone", value: "" });
  const [confirm, setConfirm] = useState("");

  const loadOo = () => api<{ items: any[] }>("/api/settings/opt-outs").then((r) => setOptouts(r.items));
  useEffect(() => {
    api<{ settings: UserSettings; usage: Record<string, number> }>("/api/settings").then((r) => { setS(r.settings); setUsage(r.usage); });
    loadOo();
  }, []);

  if (!s) return <div className="p-10 text-center"><Spinner className="mx-auto h-6 w-6" /></div>;
  const set = <K extends keyof UserSettings>(k: K, v: UserSettings[K]) => setS({ ...s, [k]: v });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { user_id, updated_at, ...body } = s as any;
      await api("/api/settings", { method: "PUT", json: body });
      toast("ok", "Configurações salvas.");
    } catch (err) {
      toast("error", (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="space-y-6">
        <Card className="space-y-4 p-6">
          <h2 className="font-semibold">Remetente</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Seu nome</Label><Input value={s.sender_name} onChange={(e) => set("sender_name", e.target.value)} placeholder="Fernando" /></div>
            <div><Label hint="opcional">Empresa / marca</Label><Input value={s.sender_company} onChange={(e) => set("sender_company", e.target.value)} /></div>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Modelos de mensagem</h2>
            <p className="mt-1 text-xs text-muted">Deixe em branco para usar o modelo padrão (que adapta o texto ao nicho e à confiança da validação). Variáveis: <code>{"{{nome}} {{nicho}} {{cidade}} {{remetente}} {{empresa}} {{assinatura}} {{beneficio}} {{observacao_site}}"}</code>. <code>{"{{observacao_site}}"}</code> nunca afirma que não há site quando isso não está confirmado.</p>
          </div>
          <div><Label>WhatsApp — texto</Label><Textarea rows={8} value={s.whatsapp_body_template} onChange={(e) => set("whatsapp_body_template", e.target.value)} placeholder={defaults.wa} /></div>
          <div><Label>E-mail — assunto</Label><Input value={s.email_subject_template} onChange={(e) => set("email_subject_template", e.target.value)} placeholder={defaults.subject} /></div>
          <div><Label>E-mail — corpo</Label><Textarea rows={10} value={s.email_body_template} onChange={(e) => set("email_body_template", e.target.value)} placeholder={defaults.body} /></div>
          <div><Label hint="incluído ao final dos e-mails">Aviso de descadastro</Label><Input value={s.optout_footer} onChange={(e) => set("optout_footer", e.target.value)} /></div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">WhatsApp — template para primeiro contato</h2>
            <p className="mt-1 text-xs text-muted">A Cloud API só permite iniciar conversa com <b>template aprovado</b> na Meta (categoria Marketing). Crie o template no Gerenciador do WhatsApp com as variáveis <code>{"{{1}}"}</code> = nome do estabelecimento e, opcionalmente, <code>{"{{2}}"}</code> = seu nome.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1"><Label>Nome do template</Label><Input value={s.whatsapp_template_name} onChange={(e) => set("whatsapp_template_name", e.target.value)} placeholder="apresentacao_sites" /></div>
            <div><Label>Idioma</Label><Input value={s.whatsapp_template_lang} onChange={(e) => set("whatsapp_template_lang", e.target.value)} placeholder="pt_BR" /></div>
            <div><Label>Variáveis no corpo</Label>
              <Select value={s.whatsapp_template_params} onChange={(e) => set("whatsapp_template_params", Number(e.target.value))}><option value={1}>1 — nome da empresa</option><option value={2}>2 — empresa + seu nome</option></Select></div>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Limites e custos das APIs</h2>
            <p className="mt-1 text-xs text-muted">Teto diário por conta. Ao atingir o limite a pesquisa é interrompida com segurança. Uso de hoje: <b>{usage.places ?? 0}</b> requisições ao Places · <b>{usage.search ?? 0}</b> consultas de pesquisa.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><Label>Places / dia</Label><Input type="number" min={1} value={s.max_places_requests_per_day} onChange={(e) => set("max_places_requests_per_day", Number(e.target.value))} /></div>
            <div><Label>Consultas de pesquisa / dia</Label><Input type="number" min={1} value={s.max_search_queries_per_day} onChange={(e) => set("max_search_queries_per_day", Number(e.target.value))} /></div>
            <div><Label>Máx. por nicho</Label><Input type="number" min={1} max={60} value={s.max_results_per_niche} onChange={(e) => set("max_results_per_niche", Number(e.target.value))} /></div>
            <div><Label hint="dias">Reutilizar validação</Label><Input type="number" min={1} max={365} value={s.revalidate_after_days} onChange={(e) => set("revalidate_after_days", Number(e.target.value))} /></div>
          </div>
        </Card>
        <div className="flex justify-end"><Button variant="primary" type="submit" loading={saving}>Salvar configurações</Button></div>
      </form>

      <Card className="space-y-4 p-6">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4 text-brand" /> Lista de supressão (LGPD)</h2>
          <p className="mt-1 text-xs text-muted">Números e e-mails aqui nunca recebem mensagens. Respostas “sair” via WhatsApp são adicionadas automaticamente (com webhook ativo).</p>
        </div>
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/settings/opt-outs", { method: "POST", json: oo }); setOo({ ...oo, value: "" }); loadOo(); } catch (er) { toast("error", (er as Error).message); } }}>
          <Select className="w-32" value={oo.kind} onChange={(e) => setOo({ ...oo, kind: e.target.value })}><option value="phone">Telefone</option><option value="email">E-mail</option></Select>
          <Input value={oo.value} onChange={(e) => setOo({ ...oo, value: e.target.value })} placeholder={oo.kind === "phone" ? "+55 11 91234-5678" : "contato@empresa.com"} required />
          <Button type="submit">Adicionar</Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {optouts.map((o) => (
            <li key={o.id} className="flex items-center justify-between py-2"><span>{o.value} <span className="text-xs text-muted">· {o.reason} · {formatDate(o.created_at)}</span></span>
              <Button size="sm" variant="ghost" onClick={async () => { await api(`/api/settings/opt-outs?id=${o.id}`, { method: "DELETE" }); loadOo(); }}>Remover</Button></li>
          ))}
          {optouts.length === 0 && <li className="py-2 text-muted">Nenhum contato na lista.</li>}
        </ul>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-semibold">Privacidade e seus dados</h2>
        <p className="text-xs text-muted">A plataforma armazena apenas informações empresariais publicamente disponíveis (nome, endereço, telefone comercial, redes). Base legal sugerida: legítimo interesse (LGPD, art. 7º, IX) para contato B2B, com opção de descadastro em toda mensagem. Você pode exportar ou eliminar tudo a qualquer momento.</p>
        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/settings/export"><Button><Download className="h-4 w-4" /> Exportar meus dados (JSON)</Button></a>
          <Input className="w-40" placeholder='Digite "EXCLUIR"' value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Button variant="danger" disabled={confirm !== "EXCLUIR"} onClick={async () => { try { await api("/api/settings/erase", { method: "POST", json: { confirm } }); toast("ok", "Todos os dados de prospecção foram eliminados."); setConfirm(""); } catch (e) { toast("error", (e as Error).message); } }}>
            <Trash2 className="h-4 w-4" /> Eliminar todos os dados
          </Button>
        </div>
      </Card>
    </div>
  );
}
