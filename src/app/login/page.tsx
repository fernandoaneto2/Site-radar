"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Radar } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { Button, Card, Input, Label } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const supabase = createClient();
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
      else router.replace("/radar");
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      else if (data.session) router.replace("/radar");
      else setInfo("Conta criada. Confirme o e-mail enviado para entrar.");
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm animate-fadeIn">
        <div className="mb-8 flex flex-col items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-black shadow-[0_0_40px_-6px_rgba(255,106,26,.7)]">
            <Radar className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-semibold">Radar de Oportunidades</h1>
          <p className="text-center text-sm text-muted">Encontre empresas sem site e inicie contatos personalizados.</p>
        </div>
        <Card className="p-6">
          {!configured && <p className="mb-4 rounded-lg border border-warn/30 bg-warn/10 p-3 text-xs text-warn">Supabase não configurado (veja .env.example).</p>}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label>E-mail</Label>
              <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label>Senha</Label>
              <Input type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <p className="text-sm text-bad" role="alert">{error}</p>}
            {info && <p className="text-sm text-ok">{info}</p>}
            <Button variant="primary" className="w-full" loading={busy} type="submit">{mode === "in" ? "Entrar" : "Criar conta"}</Button>
          </form>
          <button className="mt-4 w-full text-center text-sm text-muted hover:text-white" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Não tem conta? Criar conta" : "Já tem conta? Entrar"}
          </button>
        </Card>
      </div>
    </main>
  );
}
