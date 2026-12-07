"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, Mail, MessageCircle, Send } from "lucide-react";
import { api, Button, CloseButton, Input, Label, Modal, Spinner, Textarea, useToast } from "./ui";
import type { Establishment } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DraftResp {
  draft: { subject?: string; body: string; warnings: string[] };
  to: string;
  toLabel: string;
  connected: boolean;
  account: string | null;
  whatsapp: { templateName: string; templateParams: number; lang: string } | null;
}

export function MessageDialog({ est, channel, onClose, onDone }: { est: Establishment; channel: "whatsapp" | "email"; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [data, setData] = useState<DraftResp | null>(null);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [mode, setMode] = useState<"text" | "template">("text");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DraftResp>("/api/messages/draft", { method: "POST", json: { establishmentId: est.id, channel } })
      .then((d) => {
        setData(d);
        setTo(d.to);
        setSubject(d.draft.subject ?? "");
        setBody(d.draft.body);
        if (d.whatsapp?.templateName) setMode("template");
      })
      .catch((e) => setError(e.message));
  }, [est.id, channel]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/messages/send", { method: "POST", json: { establishmentId: est.id, channel, to, subject, body, mode: channel === "whatsapp" ? mode : "text", authorized: true } });
      toast("ok", channel === "email" ? "E-mail enviado e registrado em Leads." : "Mensagem enviada e registrada em Leads.");
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    setBusy(true);
    try {
      await api(`/api/establishments/${est.id}`, { method: "PATCH", json: { lead_status: "contato_preparado" } });
      await api(`/api/establishments/${est.id}/interactions`, { method: "POST", json: { kind: "note", body: `Rascunho (${channel === "email" ? "e-mail" : "WhatsApp"}):\n${subject ? subject + "\n\n" : ""}${body}` } });
      toast("ok", "Contato preparado e salvo em Leads.");
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const Icon = channel === "email" ? Mail : MessageCircle;
  const templateMode = channel === "whatsapp" && mode === "template";
  const canSend = !!data?.connected && ok && !!to && !!body.trim() && (channel === "whatsapp" || !!subject.trim());

  return (
    <Modal open onClose={onClose} label="Revisar mensagem">
      <div className="flex items-center justify-between border-b border-border p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-soft text-brand"><Icon className="h-4 w-4" /></span>
          <div>
            <h2 className="font-semibold">Revisar {channel === "email" ? "e-mail" : "mensagem de WhatsApp"}</h2>
            <p className="text-xs text-muted">{est.name}{data?.account ? ` · enviando de ${data.account}` : ""}</p>
          </div>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {!data && !error && <div className="flex justify-center p-12"><Spinner className="h-6 w-6" /></div>}
      {data && (
        <div className="space-y-4 p-5">
          {data.draft.warnings.length > 0 && (
            <ul className="space-y-1.5 rounded-lg border border-warn/30 bg-warn/10 p-3 text-xs text-warn">
              {data.draft.warnings.map((w) => (
                <li key={w} className="flex gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{w}</li>
              ))}
            </ul>
          )}
          <div>
            <Label>{channel === "email" ? "Para" : "Número de destino"}</Label>
            <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder={channel === "email" ? "contato@empresa.com.br" : "+55 11 91234-5678"} />
          </div>

          {channel === "whatsapp" && (
            <div className="grid grid-cols-2 gap-2 text-sm">
              {([
                ["template", "Template aprovado", "Necessário para primeiro contato"],
                ["text", "Mensagem livre", "Só dentro da janela de 24h"],
              ] as const).map(([v, t, d]) => (
                <button key={v} type="button" onClick={() => setMode(v)} className={cn("rounded-lg border p-3 text-left transition-colors", mode === v ? "border-brand bg-brand-soft" : "border-border hover:border-zinc-600")}>
                  <span className="block font-medium">{t}</span>
                  <span className="text-xs text-muted">{d}</span>
                </button>
              ))}
            </div>
          )}

          {templateMode ? (
            <div className="rounded-lg border border-border bg-bg p-3 text-sm">
              {data.whatsapp?.templateName ? (
                <>
                  <p className="text-xs text-muted">Será enviado o template <code className="text-brand">{data.whatsapp.templateName}</code> ({data.whatsapp.lang}) com os parâmetros:</p>
                  <ol className="mt-2 list-decimal pl-5 text-zinc-200">
                    <li>{est.name}</li>
                    {data.whatsapp.templateParams > 1 && <li>seu nome (Configurações)</li>}
                  </ol>
                  <p className="mt-3 text-xs text-muted">O texto abaixo é o texto de referência para criar/aprovar o template na Meta; ele não é enviado neste modo.</p>
                </>
              ) : (
                <p className="text-warn">Nenhum template configurado. Defina o nome do template aprovado em Configurações ou use mensagem livre.</p>
              )}
            </div>
          ) : null}

          {channel === "email" && (
            <div>
              <Label>Assunto</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
          )}
          <div>
            <Label hint="editável">Mensagem</Label>
            <Textarea rows={channel === "email" ? 13 : 10} value={body} onChange={(e) => setBody(e.target.value)} className={cn(templateMode && "opacity-60")} />
            <p className="mt-1 text-right text-xs text-zinc-500">{body.length} caracteres</p>
          </div>

          {!data.connected && (
            <p className="rounded-lg border border-border bg-bg p-3 text-sm text-muted">
              {channel === "email" ? "Gmail" : "WhatsApp Business"} não conectado. <a href="/integracoes" className="text-brand underline">Conectar em Integrações</a>
            </p>
          )}
          {error && <p className="rounded-lg border border-bad/30 bg-bad/10 p-3 text-sm text-bad" role="alert">{error}</p>}

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#ff6a1a]" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span>Revisei o conteúdo e <b>autorizo</b> o envio desta mensagem para <b>{to || "o destinatário"}</b>. Nada é enviado sem esta confirmação.</span>
          </label>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={saveDraft} disabled={busy}>Salvar como contato preparado</Button>
            <Button variant="primary" onClick={send} disabled={!canSend} loading={busy}>
              <Send className="h-4 w-4" /> Autorizar e enviar
            </Button>
          </div>
        </div>
      )}
      {!data && error && <p className="p-5 text-sm text-bad">{error}</p>}
    </Modal>
  );
}
