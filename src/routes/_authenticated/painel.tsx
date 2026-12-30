import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, ArrowRight } from "lucide-react";
import { useSelectedChild } from "@/lib/children";
import { activitiesQuery, levelsQuery, retryFailed, sessionsQuery } from "@/lib/content";
import { useAccount } from "@/lib/account";
import { ChildAvatar } from "@/components/avatar";
import { ErrorBox, Loading, NeedChild } from "@/components/states";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ActivityCard } from "@/components/activity-card";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({ meta: [{ title: "Painel — Mente em Jogo" }, { name: "description", content: "Resumo da jornada da criança." }] }),
  component: Painel,
});

function Painel() {
  const { child, isLoading, query: kids } = useSelectedChild();
  const { data: account } = useAccount();
  const acts = useQuery(activitiesQuery);
  const levels = useQuery(levelsQuery);
  const sessions = useQuery(sessionsQuery(child?.id));

  const retry = retryFailed(kids, acts, sessions);
  if (retry) return <ErrorBox message="Não foi possível carregar o painel." onRetry={retry} />;
  if (isLoading || acts.isLoading || sessions.isLoading) return <Loading />;
  if (!child) return <NeedChild />;

  const levelNum = child.current_level_number;
  const level = levels.data?.find((l) => l.number === levelNum);
  const levelActs = (acts.data ?? []).filter((a) => a.weeks.levels.number === levelNum);
  const done = new Set((sessions.data ?? []).map((s) => s.activity_id));
  const doneInLevel = levelActs.filter((a) => done.has(a.id)).length;
  const next = levelActs.find((a) => !done.has(a.id)) ?? levelActs[0];
  const week = next?.weeks.week_number;
  const weekActs = levelActs.filter((a) => a.weeks.week_number === week);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 rounded-3xl bg-primary p-6 text-primary-foreground md:flex-row md:items-center">
        <ChildAvatar avatarKey={child.avatar_key} size="lg" />
        <div className="flex-1">
          <p className="text-sm font-semibold opacity-90">Olá{account ? `, ${account.displayName}` : ""}! Hoje é dia de brincar com</p>
          <h1 className="text-4xl font-extrabold">{child.nickname}</h1>
          <p className="mt-1 font-semibold">Nível {levelNum} · {level?.title} {week ? `· Semana ${week}` : ""}</p>
        </div>
        <div className="w-full md:w-64">
          <p className="mb-2 text-sm font-semibold">{doneInLevel} de {levelActs.length} brincadeiras do nível</p>
          <Progress value={levelActs.length ? (doneInLevel / levelActs.length) * 100 : 0} className="h-3 bg-primary-foreground/30" />
        </div>
      </section>

      {next ? (
        <section className="rounded-3xl border bg-card p-6">
          <p className="flex items-center gap-2 text-sm font-bold text-coral"><Sparkles className="h-4 w-4" /> Sugestão de hoje</p>
          <h2 className="mt-1 text-3xl font-extrabold">{next.title}</h2>
          <p className="mt-2 text-muted-foreground">{next.description}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full"><Link to="/brincar/$slug" params={{ slug: next.slug }}>Iniciar brincadeira</Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link to="/atividades/$slug" params={{ slug: next.slug }}>Ver ficha completa</Link></Button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border bg-card p-6">
          <h2 className="text-2xl font-bold">Este nível ainda não tem brincadeiras disponíveis para você.</h2>
          <Button asChild className="mt-4 rounded-full"><Link to="/jornada">Ver jornada</Link></Button>
        </section>
      )}

      {weekActs.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Trilha da semana {week}</h2>
            <Link to="/jornada/$numero" params={{ numero: String(levelNum) }} className="flex items-center gap-1 text-sm font-bold text-primary">Ver nível <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {weekActs.map((a) => <ActivityCard key={a.id} a={a} done={done.has(a.id)} />)}
          </div>
        </section>
      )}
    </div>
  );
}
