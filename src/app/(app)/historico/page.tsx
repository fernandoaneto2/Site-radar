import { History } from "lucide-react";
import { HistoryClient } from "@/components/history-client";

export default function HistoricoPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand"><History className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-semibold">Histórico de contatos</h1>
          <p className="text-sm text-muted">Todas as mensagens enviadas e respostas recebidas por WhatsApp e e-mail.</p>
        </div>
      </header>
      <HistoryClient />
    </div>
  );
}
