import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { sessionsQuery, sessionTitlesQuery, favoritesQuery, retryFailed } from "@/lib/content";
import { useSelectedChild } from "@/lib/children";
import { COMPLETION_LABEL, INTEREST_LABEL } from "@/lib/rules";
import { ErrorBox, Loading, Empty, NeedChild } from "@/components/states";

export const Route = createFileRoute("/_authenticated/evolucao")({
  head: () => ({ meta: [{ title: "Evolução — Mente em Jogo" }, { name: "description", content: "Histórico de brincadeiras registradas." }] }),
  component: Page,
});

function Bar({ label, value, max, cls }: { label: string; value: number; max: number; cls: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="font-bold">{value}</span></div>
      <div className="mt-1 h-3 rounded-full bg-muted"><div className={`h-3 rounded-full ${cls}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>
    </div>
  );
}

function Page() {
  const { child, isLoading, query: kids } = useSelectedChild();
  const sessions = useQuery(sessionsQuery(child?.id));
  const favs = useQuery(favoritesQuery(child?.id));
  // Só busca os nomes à parte quando há registro de brincadeira bloqueada; se falhar, fica o texto genérico.
  const titles = useQuery(sessionTitlesQuery(child?.id, !!sessions.data?.some((s) => !s.activities)));
  const retry = retryFailed(kids, sessions);
  if (retry) return <ErrorBox message="Não foi possível carregar a evolução." onRetry={retry} />;
  if (isLoading || sessions.isLoading) return <Loading />;
  if (!child) return <NeedChild />;
  const list = sessions.data ?? [];
  if (list.length === 0)
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-extrabold">Evolução de {child.nickname}</h1>
        <Empty title="Ainda não há registros">Depois de brincar, toque em "Registrar realização" na ficha da atividade.</Empty>
      </div>
    );

  const skills = new Map<string, number>();
  list.forEach((s) => s.activities?.activity_skills.forEach((k) => k.skills && skills.set(k.skills.name, (skills.get(k.skills.name) ?? 0) + 1)));
  const skillArr = [...skills.entries()].sort((a, b) => b[1] - a[1]);
  const maxSkill = Math.max(...skillArr.map((s) => s[1]), 1);
  const comp = Object.keys(COMPLETION_LABEL).map((k) => [k, list.filter((s) => s.completion_status === k).length] as const);
  const distinct = new Set(list.map((s) => s.activity_id)).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Evolução de {child.nickname}</h1>
        <p className="text-sm text-muted-foreground">Representa apenas a participação e as observações feitas por você. Não é avaliação nem diagnóstico.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Registros", list.length], ["Brincadeiras diferentes", distinct], ["Favoritas", favs.data?.size ?? "—"], ["Nível atual", child.current_level_number]].map(([l, v]) => (
          <div key={l} className="rounded-3xl border bg-card p-4"><p className="font-display text-3xl font-extrabold text-primary">{v}</p><p className="text-sm text-muted-foreground">{l}</p></div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-3 rounded-3xl border bg-card p-5">
          <h2 className="text-xl font-bold">Habilidades exploradas</h2>
          {skillArr.map(([n, v]) => <Bar key={n} label={n} value={v} max={maxSkill} cls="bg-primary" />)}
        </section>
        <section className="space-y-3 rounded-3xl border bg-card p-5">
          <h2 className="text-xl font-bold">Como foram as brincadeiras</h2>
          {comp.map(([k, v]) => <Bar key={k} label={COMPLETION_LABEL[k as keyof typeof COMPLETION_LABEL]} value={v} max={list.length} cls="bg-mint" />)}
          <p className="pt-2 text-sm text-muted-foreground">Modalidade usada: Fora da Tela ({list.filter((s) => s.mode === "fisico").length})</p>
        </section>
      </div>
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="mb-3 text-xl font-bold">Histórico</h2>
        <ul className="divide-y">
          {list.map((s) => (
            <li key={s.id} className="py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {/* O banco esconde a atividade fora do plano ou despublicada; o registro da família continua. */}
                {s.activities
                  ? <Link to="/atividades/$slug" params={{ slug: s.activities.slug }} className="font-bold text-primary">{s.activities.title}</Link>
                  : titles.data?.has(s.activity_id)
                    ? <span className="flex flex-wrap items-baseline gap-x-2"><span className="font-bold">{titles.data.get(s.activity_id)}</span><span className="text-sm text-muted-foreground">Indisponível no momento</span></span>
                    : <span className="font-bold text-muted-foreground">Brincadeira indisponível no momento</span>}
                <span className="text-sm text-muted-foreground">{new Date(s.completed_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
              <p className="text-sm">{COMPLETION_LABEL[s.completion_status]}{s.interest_observation && ` · ${INTEREST_LABEL[s.interest_observation as keyof typeof INTEREST_LABEL]}`}</p>
              {s.notes && <p className="mt-1 rounded-xl bg-muted p-2 text-sm">{s.notes}</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
