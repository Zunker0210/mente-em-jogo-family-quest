import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Logo } from "./logo";
import { Button } from "./ui/button";
import { supabase } from "@/integrations/supabase/client";

export function PublicLayout({ children }: { children: ReactNode }) {
  const { data: signedIn } = useQuery({
    queryKey: ["session-flag"],
    queryFn: async () => !!(await supabase.auth.getSession()).data.session,
  });
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-semibold md:flex">
            <Link to="/como-funciona" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Como funciona</Link>
            <Link to="/planos" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Planos</Link>
          </nav>
          {signedIn ? (
            <Button asChild size="sm"><Link to="/painel">Abrir painel</Link></Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button>
              <Button asChild size="sm"><Link to="/auth" search={{ modo: "cadastro" }}>Criar conta</Link></Button>
            </div>
          )}
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-20 border-t bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm md:grid-cols-3">
          <div>
            <Logo />
            <p className="mt-3 text-muted-foreground">Aprender brincando. Descobrir pensando.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Link to="/como-funciona" className="text-muted-foreground hover:text-foreground">Como funciona</Link>
            <Link to="/planos" className="text-muted-foreground hover:text-foreground">Planos e preços</Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link to="/termos" className="text-muted-foreground hover:text-foreground">Termos de uso</Link>
            <Link to="/privacidade" className="text-muted-foreground hover:text-foreground">Política de privacidade</Link>
          </div>
        </div>
        <p className="pb-8 text-center text-xs text-muted-foreground">
          As atividades são brincadeiras de estímulo, não tratamento, diagnóstico ou teste de inteligência.
        </p>
      </footer>
    </div>
  );
}
