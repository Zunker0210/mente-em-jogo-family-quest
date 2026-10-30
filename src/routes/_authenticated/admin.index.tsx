import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { setTestPremium } from "@/lib/admin.functions";
import { Loading } from "@/components/states";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: Page,
});

const LABELS: Record<string, string> = {
  users: "Usuários", children: "Perfis infantis", premium: "Assinaturas Premium", published: "Atividades publicadas",
  drafts: "Rascunhos / revisão", sessions: "Atividades realizadas", games: "Jogos digitais publicados",
};

function Page() {
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: async () => (await supabase.rpc("admin_stats")).data as Record<string, number> });
  const audit = useQuery({
    queryKey: ["audit"],
    queryFn: async () => (await supabase.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(15)).data ?? [],
  });
  const grant = useServerFn(setTestPremium);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(g: boolean) {
    setBusy(true);
    try {
      await grant({ data: { email, grant: g, days: 30 } });
      toast.success(g ? "Premium de teste concedido por 30 dias" : "Premium removido");
      stats.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    } finally {
      setBusy(false);
    }
  }

  if (stats.isLoading) return <Loading />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(stats.data ?? {}).map(([k, v]) => (
          <div key={k} className="rounded-3xl border bg-card p-4"><p className="font-display text-3xl font-extrabold text-primary">{v}</p><p className="text-sm text-muted-foreground">{LABELS[k] ?? k}</p></div>
        ))}
      </div>
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-bold">Premium de teste</h2>
        <p className="text-sm text-muted-foreground">Conceda 30 dias de Premium a uma conta pelo e-mail. Usuários comuns não conseguem alterar o próprio plano.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input type="email" placeholder="email@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button className="rounded-full" disabled={busy || !email} onClick={() => run(true)}>Conceder</Button>
          <Button variant="outline" className="rounded-full" disabled={busy || !email} onClick={() => run(false)}>Remover</Button>
        </div>
      </section>
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="mb-2 text-xl font-bold">Auditoria recente</h2>
        <ul className="divide-y text-sm">
          {(audit.data ?? []).length === 0 && <li className="py-2 text-muted-foreground">Nenhuma ação registrada ainda.</li>}
          {(audit.data ?? []).map((l) => (
            <li key={l.id} className="flex justify-between gap-2 py-2">
              <span>{l.action} · {l.entity_type}</span>
              <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString("pt-BR")}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
