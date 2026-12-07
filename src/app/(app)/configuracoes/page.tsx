import { Settings } from "lucide-react";
import { SettingsClient } from "@/components/settings-client";
import { DEFAULT_EMAIL_BODY, DEFAULT_EMAIL_SUBJECT, DEFAULT_WHATSAPP } from "@/lib/messaging/templates";

export default function ConfiguracoesPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand"><Settings className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-semibold">Configurações</h1>
          <p className="text-sm text-muted">Remetente, mensagens, limites de custo e privacidade (LGPD).</p>
        </div>
      </header>
      <SettingsClient defaults={{ wa: DEFAULT_WHATSAPP, subject: DEFAULT_EMAIL_SUBJECT, body: DEFAULT_EMAIL_BODY }} />
    </div>
  );
}
