"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail, MessageCircle, ShieldCheck, TriangleAlert, Unplug } from "lucide-react";
import { api, Badge, Button, Card, Input, Label, useToast } from "./ui";
import { HistoryClient } from "./history-client";
import { formatDate } from "@/lib/utils";

interface Integ { provider: string; status: string; display: string | null; meta: any; last_verified_at: string | null; last_error: string | null; created_at: string }

export function IntegrationsClient({ integrations, flags, webhookUrl, notice }: { integrations: Integ[]; flags: { gmailConfigured: boolean; webhookReady: boolean; encryptionReady: boolean }; webhookUrl: string; notice: { ok: boolean; text: string } | null }) {
  const router = useRouter();
  const toast = useToast();
  const wa = integrations.find((i) => i.provider === "whatsapp");
  const gm = integrations.find((i) => i.provider === "gmail");
  const [creds, setCreds] = useState({ phoneNumberId: "", accessToken: "", wabaId: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<"whatsapp" | "email">("whatsapp");

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try { await fn(); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  }
  const verify = (p: string) => run(`v-${p}`, async () => {
    const r = await api<{ ok: boolean; display?: string; error?: string }>(`/api/integrations/${p}/verify`, { method: "POST" });
    toast(r.ok ? "ok" : "error", r.ok ? `Conexão verificada: ${r.display}` : `Falha na verificação: ${r.error}`);
    router.refresh();
  });
  const disconnect = (p: string) => run(`d-${p}`, async () => {
    if (!confirm("Desconectar? As credenciais armazenadas serão apagadas.")) return;
    await api(`/api/integrations/${p}`, { method: "DELETE" });
    toast("ok", "Integração desconectada.");
    router.refresh();
  });

  return (
    <div className="space-y-6">
      {notice && <p className={`rounded-lg border p-3 text-sm ${notice.ok ? "border-ok/30 bg-ok/10 text-ok" : "border-bad/30 bg-bad/10 text-bad"}`} role="status">{notice.text}</p>}
      {!flags.encryptionReady && <p className="flex gap-2 rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm text-warn"><TriangleAlert className="h-4 w-4 shrink-0" /> ENCRYPTION_KEY não configurada no servidor: as credenciais não podem ser armazenadas com segurança.</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* WhatsApp */}
        <Card className="space-y-4 p-6">
          <Head icon={<MessageCircle className="h-5 w-5" />} title="WhatsApp Business" sub="API oficial da Meta (Cloud API)" connected={wa?.status === "connected"} />
          {wa ? (
            <Status i={wa} extra={wa.meta?.verified_name ? `Nome verificado: ${wa.meta.verified_name}` : undefined} onVerify={() => verify("whatsapp")} onDisconnect={() => disconnect("whatsapp")} busy={busy} p="whatsapp" />
          ) : null}
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); run("wa", async () => { const r = await api<{ display: string }>("/api/integrations/whatsapp", { method: "POST", json: { ...creds, wabaId: creds.wabaId || undefined } }); toast("ok", `WhatsApp conectado: ${r.display}`); setCreds({ phoneNumberId: "", accessToken: "", wabaId: "" }); router.refresh(); }); }}
          >
            <p className="text-xs text-muted">{wa ? "Atualizar credenciais" : "Vincular número comercial"} — encontre o ID do número e o token no painel Meta for Developers › WhatsApp › API Setup. Use um token permanente (usuário do sistema).</p>
            <div><Label>ID do número de telefone</Label><Input required inputMode="numeric" value={creds.phoneNumberId} onChange={(e) => setCreds({ ...creds, phoneNumberId: e.target.value })} placeholder="1234567890123" /></div>
            <div><Label>Token de acesso</Label><Input required type="password" autoComplete="off" value={creds.accessToken} onChange={(e) => setCreds({ ...creds, accessToken: e.target.value })} placeholder="EAAG…" /></div>
            <Button variant="primary" type="submit" loading={busy === "wa"} className="w-full">Validar e conectar</Button>
          </form>
          <details className="text-xs text-muted">
            <summary className="cursor-pointer select-none">Webhook (respostas e status de entrega)</summary>
            <div className="mt-2 space-y-1.5">
              <p>URL de callback: <code className="break-all text-brand">{webhookUrl}</code></p>
              <p>Assine o campo <code>messages</code>. Defina <code>WHATSAPP_VERIFY_TOKEN</code> e <code>WHATSAPP_APP_SECRET</code> no servidor.</p>
              <p>Estado: {flags.webhookReady ? <span className="text-ok">configurado</span> : <span className="text-warn">variáveis ausentes — respostas não serão registradas automaticamente</span>}</p>
              <p>Importante: o primeiro contato com alguém fora da janela de 24h exige <b>template aprovado</b> pela Meta (defina em Configurações).</p>
            </div>
          </details>
        </Card>

        {/* Gmail */}
        <Card className="space-y-4 p-6">
          <Head icon={<Mail className="h-5 w-5" />} title="Gmail" sub="Login Google (OAuth 2.0) — sem senhas" connected={gm?.status === "connected"} />
          {gm ? <Status i={gm} onVerify={() => verify("gmail")} onDisconnect={() => disconnect("gmail")} busy={busy} p="gmail" /> : null}
          <p className="text-xs text-muted">Permissão solicitada: somente <b>enviar e-mails</b> (<code>gmail.send</code>). A plataforma não lê sua caixa de entrada. Os e-mails saem da sua própria conta.</p>
          {flags.gmailConfigured ? (
            <a href="/api/integrations/gmail/connect"><Button variant={gm ? "secondary" : "primary"} className="w-full">{gm ? "Reconectar conta Google" : "Conectar conta Google"}</Button></a>
          ) : (
            <p className="rounded-lg border border-warn/30 bg-warn/10 p-3 text-xs text-warn">Defina GOOGLE_OAUTH_CLIENT_ID e GOOGLE_OAUTH_CLIENT_SECRET no servidor (redirect URI: <code>/api/integrations/gmail/callback</code>).</p>
          )}
          <p className="flex gap-2 text-xs text-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-ok" /> O token de atualização é armazenado criptografado (AES-256-GCM).</p>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold">Histórico de mensagens</h2>
          <div className="flex rounded-lg border border-border p-0.5 text-sm">
            {(["whatsapp", "email"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1 ${tab === t ? "bg-brand-soft text-brand" : "text-zinc-400"}`}>{t === "email" ? "Gmail" : "WhatsApp"}</button>
            ))}
          </div>
        </div>
        <HistoryClient key={tab} provider={tab} />
      </section>
    </div>
  );
}

function Head({ icon, title, sub, connected }: { icon: React.ReactNode; title: string; sub: string; connected: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-soft text-brand">{icon}</span>
      <div className="flex-1"><h2 className="font-semibold">{title}</h2><p className="text-xs text-muted">{sub}</p></div>
      <Badge tone={connected ? "ok" : "muted"}>{connected ? "Conectado" : "Não conectado"}</Badge>
    </div>
  );
}

function Status({ i, extra, onVerify, onDisconnect, busy, p }: { i: Integ; extra?: string; onVerify: () => void; onDisconnect: () => void; busy: string | null; p: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-bg p-4 text-sm">
      <p className="flex items-center gap-2"><CheckCircle2 className={`h-4 w-4 ${i.status === "connected" ? "text-ok" : "text-bad"}`} /><b>{i.display}</b></p>
      {extra && <p className="text-xs text-muted">{extra}</p>}
      <p className="text-xs text-muted">Última verificação: {formatDate(i.last_verified_at, true)}</p>
      {i.last_error && <p className="text-xs text-bad">{i.last_error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={onVerify} loading={busy === `v-${p}`}>Verificar conexão</Button>
        <Button size="sm" variant="danger" onClick={onDisconnect} loading={busy === `d-${p}`}><Unplug className="h-3.5 w-3.5" /> Desconectar</Button>
      </div>
    </div>
  );
}
