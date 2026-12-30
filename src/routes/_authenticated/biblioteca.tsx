import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { activitiesQuery, retryFailed, sessionsQuery, skillsQuery } from "@/lib/content";
import { useSelectedChild } from "@/lib/children";
import { useFavorites } from "@/lib/use-favorite";
import { ActivityCard } from "@/components/activity-card";
import { Loading, Empty, ErrorBox } from "@/components/states";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/biblioteca")({
  head: () => ({ meta: [{ title: "Biblioteca — Mente em Jogo" }, { name: "description", content: "Pesquise e filtre brincadeiras." }] }),
  component: Page,
});

const ALL = "todos";

function F({ value, onChange, placeholder, items }: { value: string; onChange: (v: string) => void; placeholder: string; items: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="rounded-full bg-card" aria-label={placeholder}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{placeholder}: todos</SelectItem>
        {items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function Page() {
  const acts = useQuery(activitiesQuery);
  const skills = useQuery(skillsQuery);
  const { child, query: kids } = useSelectedChild();
  const sessions = useQuery(sessionsQuery(child?.id));
  const { favorites, query: favs } = useFavorites(child?.id);
  const [text, setText] = useState("");
  const [level, setLevel] = useState(ALL);
  const [week, setWeek] = useState(ALL);
  const [skill, setSkill] = useState(ALL);
  const [duration, setDuration] = useState(ALL);
  const [status, setStatus] = useState(ALL);

  const done = useMemo(() => new Set((sessions.data ?? []).map((s) => s.activity_id)), [sessions.data]);
  const list = acts.data ?? [];
  const levelsAvail = [...new Set(list.map((a) => a.weeks.levels.number))];
  const weeksAvail = [...new Set(list.filter((a) => level === ALL || a.weeks.levels.number === Number(level)).map((a) => a.weeks.week_number))];

  const filtered = list.filter((a) => {
    const t = text.trim().toLowerCase();
    if (t && !(a.title.toLowerCase().includes(t) || a.materials.join(" ").toLowerCase().includes(t) || a.description.toLowerCase().includes(t))) return false;
    if (level !== ALL && a.weeks.levels.number !== Number(level)) return false;
    if (week !== ALL && a.weeks.week_number !== Number(week)) return false;
    if (skill !== ALL && !a.activity_skills.some((s) => s.skills?.key === skill)) return false;
    if (duration === "curta" && (a.duration_minutes ?? 0) > 10) return false;
    if (duration === "longa" && (a.duration_minutes ?? 0) <= 10) return false;
    if (status === "feitas" && !done.has(a.id)) return false;
    if (status === "nao" && done.has(a.id)) return false;
    if (status === "favoritas" && !favorites.has(a.id)) return false;
    return true;
  });
  const retry = retryFailed(acts, skills, kids, sessions, favs);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Biblioteca</h1>
        <p className="text-muted-foreground">Todas as brincadeiras disponíveis no seu plano, com Modo Fora da Tela.</p>
      </div>
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="h-12 rounded-full bg-card pl-10" placeholder="Buscar por nome ou material (ex.: copos)" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <F value={level} onChange={(v) => { setLevel(v); setWeek(ALL); }} placeholder="Nível" items={levelsAvail.map((n) => [String(n), `Nível ${n}`])} />
        <F value={week} onChange={setWeek} placeholder="Semana" items={weeksAvail.map((n) => [String(n), `Semana ${n}`])} />
        <F value={skill} onChange={setSkill} placeholder="Habilidade" items={(skills.data ?? []).map((s) => [s.key, s.name])} />
        <F value={duration} onChange={setDuration} placeholder="Duração" items={[["curta", "Até 10 min"], ["longa", "Mais de 10 min"]]} />
        <F value={status} onChange={setStatus} placeholder="Status" items={[["feitas", "Já realizadas"], ["nao", "Ainda não feitas"], ["favoritas", "Favoritas"]]} />
      </div>
      {retry && <ErrorBox message={acts.data ? "Parte dos dados não carregou. Filtros e marcações podem estar incompletos." : "Não foi possível carregar as atividades."} onRetry={retry} />}
      {!acts.data ? (
        !retry && <Loading />
      ) : filtered.length === 0 ? (
        <Empty title="Nenhuma brincadeira encontrada">Tente remover algum filtro.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((a) => <ActivityCard key={a.id} a={a} done={done.has(a.id)} favorite={favorites.has(a.id)} />)}
        </div>
      )}
    </div>
  );
}
