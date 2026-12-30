import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, CheckCircle2, PlayCircle, Hourglass, Star } from "lucide-react";
import { levelsQuery, retryFailed, sessionsQuery, activitiesQuery } from "@/lib/content";
import { useAccount } from "@/lib/account";
import { useSelectedChild } from "@/lib/children";
import { canAccessLevel, levelState, LEVEL_STATE_LABEL, type LevelState } from "@/lib/rules";
import { ErrorBox, Loading } from "@/components/states";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/jornada/")({
  head: () => ({ meta: [{ title: "Jornada de níveis — Mente em Jogo" }, { name: "description", content: "Os dez níveis da jornada." }] }),
  component: Page,
});

const STYLE: Record<LevelState, { cls: string; icon: typeof Lock }> = {
  disponivel: { cls: "bg-card", icon: Star },
  andamento: { cls: "bg-sky border-primary", icon: PlayCircle },
  concluido: { cls: "bg-accent border-mint", icon: CheckCircle2 },
  premium: { cls: "bg-sun/20", icon: Lock },
  preparacao: { cls: "bg-muted opacity-80", icon: Hourglass },
};

function Page() {
  const levels = useQuery(levelsQuery);
  const acts = useQuery(activitiesQuery);
  const accountQ = useAccount();
  const account = accountQ.data;
  const { child, isLoading, query: kids } = useSelectedChild();
  const sessions = useQuery(sessionsQuery(child?.id));
  const retry = retryFailed(levels, acts, accountQ, kids, sessions);
  if (retry) return <ErrorBox message="Não foi possível carregar a jornada." onRetry={retry} />;
  if (levels.isLoading || acts.isLoading || accountQ.isLoading || isLoading || sessions.isLoading) return <Loading />;
  const done = new Set((sessions.data ?? []).map((s) => s.activity_id));

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Jornada de níveis</h1>
      <p className="mt-1 text-muted-foreground">Trilhas progressivas de desafio. Dá para repetir, voltar e escolher outros caminhos.</p>
      <ol className="relative mt-8 space-y-4 before:absolute before:bottom-4 before:left-7 before:top-4 before:w-1 before:rounded before:bg-border">
        {(levels.data ?? []).map((l) => {
          const accessible = canAccessLevel(l.number, { isPremium: !!account?.isPremium, isAdmin: !!account?.isAdmin });
          const doneDistinct = (acts.data ?? []).filter((a) => a.weeks.levels.number === l.number && done.has(a.id)).length;
          const st = levelState({ levelNumber: l.number, publishedCount: l.publishedCount, accessible, doneDistinct });
          const S = STYLE[st];
          return (
            <li key={l.id} className="relative">
              <Link to="/jornada/$numero" params={{ numero: String(l.number) }} className={cn("ml-0 flex items-center gap-4 rounded-3xl border p-4 transition hover:shadow-soft", S.cls)}>
                <span className="z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary font-display text-2xl font-extrabold text-primary-foreground">{l.number}</span>
                <div className="flex-1">
                  <h2 className="text-xl font-bold">{l.title}</h2>
                  <p className="text-sm text-muted-foreground">{l.objectives}</p>
                </div>
                <span className="hidden items-center gap-1 rounded-full bg-background px-3 py-1 text-xs font-bold sm:flex">
                  <S.icon className="h-4 w-4" /> {LEVEL_STATE_LABEL[st]}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
