import { queryOptions, type UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Se alguma leitura falhou (ou parou por falta de conexão) sem nada para mostrar, devolve a função que
 * tenta de novo só as que faltam. Atualização que falha com dados já na tela não conta.
 */
export function retryFailed(...queries: Pick<UseQueryResult, "data" | "isError" | "fetchStatus" | "refetch">[]) {
  const failed = queries.filter((q) => q.data === undefined && (q.isError || q.fetchStatus === "paused"));
  return failed.length ? () => failed.forEach((q) => void q.refetch()) : undefined;
}

const ACTIVITY_SELECT =
  "*, weeks!inner(week_number, title, levels!inner(number, title)), activity_skills(skills(key, name))";

export const levelsQuery = queryOptions({
  queryKey: ["levels"],
  queryFn: async () => {
    const [levels, weeks, summary] = await Promise.all([
      supabase.from("levels").select("*").order("number"),
      supabase.from("weeks").select("*").order("week_number"),
      supabase.rpc("level_summary"),
    ]);
    const error = levels.error ?? weeks.error ?? summary.error;
    if (error) throw error;
    const counts = new Map((summary.data ?? []).map((s) => [s.level_id, Number(s.published_count)]));
    return (levels.data ?? []).map((l) => ({
      ...l,
      publishedCount: counts.get(l.id) ?? 0,
      weeks: (weeks.data ?? []).filter((w) => w.level_id === l.id),
    }));
  },
});

async function fetchActivities() {
    const { data, error } = await supabase
      .from("activities")
      .select(ACTIVITY_SELECT)
      .eq("status", "published")
      .order("sort_order");
    if (error) throw error;
    return (data ?? []).sort((a, b) => a.weeks.week_number - b.weeks.week_number || a.position - b.position);
}
export const activitiesQuery = queryOptions({ queryKey: ["activities", "published"], queryFn: fetchActivities });
export type ActivityRow = Awaited<ReturnType<typeof fetchActivities>>[number];

export const activityBySlugQuery = (slug: string) =>
  queryOptions({
    queryKey: ["activity", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("activities").select(ACTIVITY_SELECT).eq("slug", slug).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const sessionsQuery = (childId: string | undefined) =>
  queryOptions({
    queryKey: ["sessions", childId],
    enabled: !!childId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_sessions")
        .select("*, activities(title, slug, activity_skills(skills(key, name)), weeks(week_number, levels(number)))")
        .eq("child_id", childId!)
        .order("completed_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

/** Nomes das brincadeiras já registradas pela família, inclusive as que o banco hoje esconde (fora do plano ou despublicadas). */
export const sessionTitlesQuery = (childId: string | undefined, enabled: boolean) =>
  queryOptions({
    queryKey: ["sessions", childId, "titles"],
    enabled: enabled && !!childId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_session_activity_titles");
      if (error) throw error;
      return new Map((data ?? []).map((t) => [t.activity_id, t.title]));
    },
  });

export const favoritesQuery = (childId: string | undefined) =>
  queryOptions({
    queryKey: ["favorites", childId],
    enabled: !!childId,
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("activity_id").eq("child_id", childId!);
      if (error) throw error;
      return new Set((data ?? []).map((f) => f.activity_id));
    },
  });

export const skillsQuery = queryOptions({
  queryKey: ["skills"],
  queryFn: async () => {
    const { data, error } = await supabase.from("skills").select("*").order("name");
    if (error) throw error;
    return data;
  },
});
