import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Mente em Jogo — início">
      <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary">
        <span className="absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-sun" />
        <span className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-coral" />
        <span className="absolute bottom-1.5 left-1.5 h-2.5 w-2.5 rounded-sm bg-mint" />
      </span>
      <span className="font-display text-xl font-bold leading-none text-foreground">Mente em Jogo</span>
    </Link>
  );
}
