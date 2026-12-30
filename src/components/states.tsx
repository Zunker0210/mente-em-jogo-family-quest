import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "./ui/button";

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-muted-foreground" role="status">
      <span className="h-3 w-3 animate-bounce rounded-full bg-primary" />
      <span className="h-3 w-3 animate-bounce rounded-full bg-mint [animation-delay:120ms]" />
      <span className="h-3 w-3 animate-bounce rounded-full bg-coral [animation-delay:240ms]" />
      {label}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed bg-card p-8 text-center">
      <h3 className="text-xl font-bold">{title}</h3>
      {children && <p className="mt-2 text-muted-foreground">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function NeedChild() {
  return (
    <Empty title="Cadastre o perfil da criança" action={<Button asChild className="rounded-full"><Link to="/filhos">Cadastrar perfil</Link></Button>}>
      Para registrar brincadeiras e favoritos, primeiro crie um perfil com o apelido da criança.
    </Empty>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl bg-destructive/10 p-4 text-destructive" role="alert">
      {message}
      {onRetry && <Button variant="outline" className="mt-3 block rounded-full text-foreground" onClick={onRetry}>Tentar novamente</Button>}
    </div>
  );
}
