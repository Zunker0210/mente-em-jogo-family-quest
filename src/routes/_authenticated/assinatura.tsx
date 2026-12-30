import { createFileRoute } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
import { useAccount } from "@/lib/account";
import { retryFailed } from "@/lib/content";
import { PlansGrid } from "@/components/plans-grid";
import { ErrorBox, Loading } from "@/components/states";
import { familyPremiumNotice, premiumDate, premiumSituation, subscriptionSituation } from "@/lib/admin-premium";

export const Route = createFileRoute("/_authenticated/assinatura")({
  head: () => ({
    meta: [
      { title: "Minha assinatura — Mente em Jogo" },
      { name: "description", content: "Seu plano atual." },
      { property: "og:title", content: "Minha assinatura — Mente em Jogo" },
      { property: "og:description", content: "Seu plano atual." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const account = useAccount();
  const { data } = account;
  const retry = retryFailed(account);
  if (retry) return <ErrorBox message="Não foi possível carregar sua assinatura." onRetry={retry} />;
  if (!data) return <Loading />;
  const sub = data.subscription;
  const notice = sub?.provider === "admin" ? familyPremiumNotice(sub.current_period_end) : null;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Minha assinatura</h1>
      {notice && (
        <div
          role="status"
          className={`rounded-3xl p-5 text-sm ${sub?.current_period_end && premiumSituation(sub.current_period_end).kind === "expired" ? "bg-coral/15" : "bg-sun/25"}`}
        >
          {notice}
        </div>
      )}
      <section className="rounded-3xl border bg-card p-6">
        <p className="text-sm text-muted-foreground">Plano atual</p>
        <p className="text-3xl font-extrabold">{data.isPremium ? "Premium" : "Gratuito"}</p>
        {sub && (
          <p className="mt-1 text-sm text-muted-foreground">
            Situação: {subscriptionSituation(sub.status, sub.current_period_end)}
            {sub.current_period_end && ` · ${premiumSituation(sub.current_period_end).kind === "expired" ? "venceu em" : "válido até"} ${premiumDate(sub.current_period_end)}`}
            {sub.granted_by_admin && " · concedido pela equipe"}
          </p>
        )}
      </section>
      <div className="flex items-start gap-3 rounded-3xl bg-sun/25 p-5">
        <CreditCard className="mt-0.5 h-6 w-6 shrink-0" />
        <div>
          <p className="font-bold">Contratação do Premium em preparação</p>
          <p className="text-sm">
            A contratação online do plano Premium está em preparação e ainda não há cobrança pelo
            site. Seu plano atual continua funcionando normalmente.
          </p>
        </div>
      </div>
      <PlansGrid current={data.isPremium ? "premium" : "free"} />
    </div>
  );
}
