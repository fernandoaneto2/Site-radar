import { redirect } from "next/navigation";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import { MobileNav, Sidebar } from "@/components/sidebar";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) {
    return (
      <main className="mx-auto max-w-xl p-10">
        <Card className="space-y-3 p-6">
          <h1 className="text-lg font-semibold">Configuração necessária</h1>
          <p className="text-sm text-muted">
            Defina <code className="text-brand">NEXT_PUBLIC_SUPABASE_URL</code> e <code className="text-brand">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (veja <code>.env.example</code>) e aplique a migration em{" "}
            <code>supabase/migrations/0001_init.sql</code>. Detalhes no README.
          </p>
        </Card>
      </main>
    );
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return (
    <div className="flex min-h-screen">
      <Sidebar email={data.user.email ?? ""} />
      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-10 md:pb-10 md:pt-8">{children}</main>
      <MobileNav />
    </div>
  );
}
