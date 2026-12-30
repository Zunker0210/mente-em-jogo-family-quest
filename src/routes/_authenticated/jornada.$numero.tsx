import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, Hourglass, ArrowLeft } from "lucide-react";
import { levelsQuery, activitiesQuery, retryFailed, sessionsQuery } from "@/lib/content";
import { useAccount } from "@/lib/account";
import { useSelectedChild } from "@/lib/children";
import { useFavorites } from "@/lib/use-favorite";
import { canAccessLevel } from "@/lib/rules";
import { ActivityCard } from "@/components/activity-card";
import { ErrorBox, Loading, Empty } from "@/components/states";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/jornada/$numero")({
  head: ({ params }) => ({ meta: [{ title: `Nível ${params.numero} — Mente em Jogo` }, { name: "description", content: "Semanas e brincadeiras do nível." }] }),
  component: Page,
});

function Page() {
  const { numero } = Route.useParams();
  const n = Number(numero);
  const levels = useQuery(levelsQuery);
  const acts = useQuery(activitiesQuery);
  const accountQ = useAccount();
  const account = accountQ.data;
  const { child, isLoading, query: kids } = useSelectedChild();
  const sessions = useQuery(sessionsQuery(child?.id));
  const { favorites } = useFavorites(child?.id);
  const retry = retryFailed(levels, acts, accountQ, kids, sessions);
  if (retry) return <ErrorBox message="Não foi possível carregar este nível." onRetry={retry} />;
  if (levels.isLoading || acts.isLoading || accountQ.isLoading || isLoading || sessions.isLoading) return <Loading />;
  const level = levels.data?.find((l) => l.number === n);
  if (!level) return <Empty title="Nível não encontrado" />;
  const accessible = canAccessLevel(n, { isPremium: !!account?.isPremium, isAdmin: !!account?.isAdmin });
  const done = new Set((sessions.data ?? []).map((s) => s.activity_id));

  return (
    <div className="space-y-6">
      <Link to="/jornada" className="inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Jornada</Link>
      <header className="rounded-3xl bg-sky p-6">
        <p className="font-display text-lg font-bold text-primary">Nível {level.number}</p>
        <h1 className="text-4xl font-extrabold">{level.title}</h1>
        <p className="mt-2">{level.description}</p>
        <p className="mt-2 text-sm text-muted-foreground"><strong>Objetivos:</strong> {level.objectives}</p>
      </header>

      {level.publishedCount === 0 ? (
        <Empty title="Conteúdo em preparação">As brincadeiras deste nível estão sendo elaboradas e revisadas. Em breve!</Empty>
      ) : !accessible ? (
        <Empty title="Nível Premium" action={<Button asChild className="rounded-full"><Link to="/assinatura">Conhecer o Premium</Link></Button>}>
          <Lock className="mx-auto mb-2 h-6 w-6" />
          Este nível tem {level.publishedCount} brincadeiras publicadas, disponíveis no plano Premium.
        </Empty>
      ) : (
        level.weeks.map((w) => {
          const list = (acts.data ?? []).filter((a) => a.week_id === w.id);
          return (
            <section key={w.id}>
              <h2 className="text-2xl font-bold">{w.title}</h2>
              <p className="mb-3 text-sm text-muted-foreground">{w.objectives}</p>
              {list.length === 0 ? (
                <p className="flex items-center gap-2 text-muted-foreground"><Hourglass className="h-4 w-4" /> Em preparação</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {list.map((a) => <ActivityCard key={a.id} a={a} done={done.has(a.id)} favorite={favorites.has(a.id)} />)}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
