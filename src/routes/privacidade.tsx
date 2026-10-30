import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de privacidade — Mente em Jogo" },
      { name: "description", content: "Como o Mente em Jogo trata os dados de responsáveis e crianças." },
      { property: "og:title", content: "Política de privacidade — Mente em Jogo" },
      { property: "og:description", content: "Privacidade desde a concepção e minimização de dados." },
    ],
  }),
  component: () => <LegalPage settingKey="privacy" />,
});
