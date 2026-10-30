import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de uso — Mente em Jogo" },
      { name: "description", content: "Termos de uso da plataforma Mente em Jogo." },
      { property: "og:title", content: "Termos de uso — Mente em Jogo" },
      { property: "og:description", content: "Condições de uso da plataforma Mente em Jogo." },
    ],
  }),
  component: () => <LegalPage settingKey="terms" />,
});
