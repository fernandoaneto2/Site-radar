import { KeyRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { IntegrationsClient } from "@/components/integrations-client";
import { appUrl } from "@/lib/messaging/gmail";

export const dynamic = "force-dynamic";

export default async function IntegracoesPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const supabase = await createClient();
  // nunca enviar encrypted_credentials ao navegador
  const { data } = await supabase.from("integrations").select("provider,status,display,meta,last_verified_at,last_error,created_at");
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand"><KeyRound className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-semibold">Integrações</h1>
          <p className="text-sm text-muted">Conecte suas contas. Nenhuma mensagem é enviada sem a sua autorização.</p>
        </div>
      </header>
      <IntegrationsClient
        integrations={data ?? []}
        flags={{ gmailConfigured: !!(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET), webhookReady: !!(process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN), encryptionReady: !!process.env.ENCRYPTION_KEY }}
        webhookUrl={`${appUrl()}/api/webhooks/whatsapp`}
        notice={sp.gmail === "ok" ? { ok: true, text: "Gmail conectado com sucesso." } : sp.erro ? { ok: false, text: errText(sp.erro) } : null}
      />
    </div>
  );
}

function errText(e: string) {
  return (
    { gmail_nao_configurado: "OAuth do Google não configurado no servidor (GOOGLE_OAUTH_CLIENT_ID/SECRET).", acesso_negado: "Você negou o acesso à conta Google.", estado_invalido: "Sessão de autorização inválida. Tente conectar novamente." } as Record<string, string>
  )[e] ?? e;
}
