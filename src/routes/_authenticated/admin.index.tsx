import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminPremium } from "@/components/admin-premium";
import { retryFailed } from "@/lib/content";
import { ErrorBox, Loading } from "@/components/states";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Administração — Mente em Jogo" },
      { name: "description", content: "Concessão de Premium e visão geral administrativa." },
      { property: "og:title", content: "Administração — Mente em Jogo" },
      { property: "og:description", content: "Concessão de Premium e visão geral administrativa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const LABELS: Record<string, string> = {
  users: "Usuários",
  children: "Perfis infantis",
  premium: "Assinaturas Premium",
  published: "Atividades publicadas",
  drafts: "Rascunhos / revisão",
  sessions: "Atividades realizadas",
  games: "Jogos digitais publicados",
};

function Page() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_stats");
      if (error) throw error;
      return data as Record<string, number>;
    },
  });
  const audit = useQuery({
    queryKey: ["audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data;
    },
  });
  const retryStats = retryFailed(stats);
  const retryAudit = retryFailed(audit);
  return (
    <div className="space-y-6">
      {retryStats && <ErrorBox message="Não foi possível carregar os números." onRetry={retryStats} />}
      {/* Só os números esperam: trocar a página inteira apagaria o que está digitado no Premium. */}
      {stats.isLoading && <Loading />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(stats.data ?? {}).map(([k, v]) => (
          <div key={k} className="rounded-3xl border bg-card p-4">
            <p className="font-display text-3xl font-extrabold text-primary">{v}</p>
            <p className="text-sm text-muted-foreground">{LABELS[k] ?? k}</p>
          </div>
        ))}
      </div>
      <AdminPremium />
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="mb-2 text-xl font-bold">Auditoria recente</h2>
        {retryAudit && <ErrorBox message="Não foi possível carregar a auditoria." onRetry={retryAudit} />}
        {audit.isLoading && <Loading />}
        <ul className="divide-y text-sm">
          {audit.data?.length === 0 && (
            <li className="py-2 text-muted-foreground">Nenhuma ação registrada ainda.</li>
          )}
          {(audit.data ?? []).map((l) => (
            <li key={l.id} className="flex justify-between gap-2 py-2">
              <span>
                {l.action} · {l.entity_type}
              </span>
              <span className="text-muted-foreground">
                {new Date(l.created_at).toLocaleString("pt-BR")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
