import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public-layout";
import { PlansGrid } from "@/components/plans-grid";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos e preços — Mente em Jogo" },
      { name: "description", content: "Compare o plano Gratuito e o Premium do Mente em Jogo." },
      { property: "og:title", content: "Planos do Mente em Jogo" },
      { property: "og:description", content: "Comece grátis com o nível 1 completo." },
    ],
  }),
  component: () => (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14">
        <h1 className="text-4xl font-extrabold">Planos e preços</h1>
        <p className="mt-3 text-muted-foreground">Comece grátis com o nível 1 completo. A assinatura Premium online será liberada em breve.</p>
        <div className="mt-8"><PlansGrid /></div>
      </div>
    </PublicLayout>
  ),
});
