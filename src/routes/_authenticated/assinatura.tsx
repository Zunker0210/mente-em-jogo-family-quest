import { createFileRoute } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
import { useAccount } from "@/lib/account";
import { PlansGrid } from "@/components/plans-grid";
import { Loading } from "@/components/states";

export const Route = createFileRoute("/_authenticated/assinatura")({
  head: () => ({ meta: [{ title: "Minha assinatura — Mente em Jogo" }, { name: "description", content: "Seu plano atual." }] }),
  component: Page,
});

function Page() {
  const { data, isLoading } = useAccount();
  if (isLoading || !data) return <Loading />;
  const sub = data.subscription;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Minha assinatura</h1>
      <section className="rounded-3xl border bg-card p-6">
        <p className="text-sm text-muted-foreground">Plano atual</p>
        <p className="text-3xl font-extrabold">{data.isPremium ? "Premium" : "Gratuito"}</p>
        {sub && (
          <p className="mt-1 text-sm text-muted-foreground">
            Situação: {sub.status}
            {sub.current_period_end && ` · válido até ${new Date(sub.current_period_end).toLocaleDateString("pt-BR")}`}
            {sub.granted_by_admin && " · concedido pela equipe"}
          </p>
        )}
      </section>
      <div className="flex items-start gap-3 rounded-3xl bg-sun/25 p-5">
        <CreditCard className="mt-0.5 h-6 w-6 shrink-0" />
        <div>
          <p className="font-bold">Contratação do Premium em preparação</p>
          <p className="text-sm">A contratação online do plano Premium está em preparação e ainda não há cobrança pelo site. Seu plano atual continua funcionando normalmente.</p>
        </div>
      </div>
      <PlansGrid current={data.isPremium ? "premium" : "free"} />
    </div>
  );
}
