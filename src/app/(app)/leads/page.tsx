import { Users } from "lucide-react";
import { ResultsExplorer } from "@/components/results-explorer";

export default function LeadsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand"><Users className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-semibold">Leads</h1>
          <p className="text-sm text-muted">Estabelecimentos que você está acompanhando. Contatos enviados entram aqui automaticamente.</p>
        </div>
      </header>
      <ResultsExplorer scope="leads" emptyHint="Ao enviar uma mensagem ou usar “Adicionar aos Leads” em uma oportunidade, ela aparece aqui." />
    </div>
  );
}
