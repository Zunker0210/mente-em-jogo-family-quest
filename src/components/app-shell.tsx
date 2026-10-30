import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Home, Map, Library, Heart, LineChart, Users, Settings, CreditCard, Shield, LogOut, ChevronDown } from "lucide-react";
import { Logo } from "./logo";
import { ChildAvatar } from "./avatar";
import { useSelectedChild } from "@/lib/children";
import { useAccount } from "@/lib/account";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const NAV = [
  { to: "/painel", label: "Início", icon: Home },
  { to: "/jornada", label: "Jornada", icon: Map },
  { to: "/biblioteca", label: "Biblioteca", icon: Library },
  { to: "/favoritos", label: "Favoritos", icon: Heart },
  { to: "/evolucao", label: "Evolução", icon: LineChart },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { child, list, select } = useSelectedChild();
  const { data: account } = useAccount();
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-0">
      <header className="no-print sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted" activeProps={{ className: "bg-secondary text-secondary-foreground" }}>
                {n.label}
              </Link>
            ))}
          </nav>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-3" aria-label="Trocar perfil e conta">
              {child ? <ChildAvatar avatarKey={child.avatar_key} size="sm" /> : <Users className="m-1.5 h-5 w-5" />}
              <span className="max-w-24 truncate text-sm font-bold">{child?.nickname ?? "Perfis"}</span>
              <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {list.length > 0 && <DropdownMenuLabel>Brincando com</DropdownMenuLabel>}
              {list.map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => select(c.id)} className="gap-2">
                  <ChildAvatar avatarKey={c.avatar_key} size="sm" /> {c.nickname} {c.id === child?.id && "✓"}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild><Link to="/filhos"><Users className="h-4 w-4" /> Meus filhos</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/assinatura"><CreditCard className="h-4 w-4" /> Minha assinatura</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/configuracoes"><Settings className="h-4 w-4" /> Configurações</Link></DropdownMenuItem>
              {account?.isAdmin && (
                <DropdownMenuItem asChild><Link to="/admin"><Shield className="h-4 w-4" /> Administração</Link></DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={signOut}><LogOut className="h-4 w-4" /> Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} className="flex flex-col items-center gap-0.5 py-2 text-xs font-semibold text-muted-foreground" activeProps={{ className: "text-primary" }}>
            <n.icon className="h-5 w-5" />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
