"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, History, KeyRound, LogOut, Radar, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/radar", label: "Radar", icon: Radar, highlight: true },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/historico", label: "Histórico de contatos", icon: History },
  { href: "/integracoes", label: "Integrações", icon: KeyRound },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

export function Sidebar({ email }: { email: string }) {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface/60 p-4 md:flex">
      <Link href="/radar" className="mb-8 flex items-center gap-2.5 px-2 pt-1">
        <span className="relative grid h-9 w-9 place-items-center rounded-lg bg-brand text-black">
          <Radar className="h-5 w-5" />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold">Radar</span>
          <span className="block text-[11px] text-muted">Inteligência comercial</span>
        </span>
      </Link>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon, highlight }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active ? "bg-brand-soft text-brand" : "text-zinc-400 hover:bg-elevated hover:text-white",
                highlight && !active && "text-zinc-200",
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
              {highlight && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand" />}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border pt-3">
        <p className="truncate px-2 pb-2 text-xs text-muted" title={email}>{email}</p>
        <form action="/api/auth/signout" method="post">
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-400 transition-colors hover:bg-elevated hover:text-white">
            <LogOut className="h-[18px] w-[18px]" /> Sair
          </button>
        </form>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border bg-surface/95 p-1 backdrop-blur md:hidden">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-label={label} className={cn("grid place-items-center rounded-lg p-3", path.startsWith(href) ? "text-brand" : "text-zinc-500")}>
          <Icon className="h-5 w-5" />
        </Link>
      ))}
    </nav>
  );
}
