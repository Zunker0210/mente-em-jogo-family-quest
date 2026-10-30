import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/como-funciona")({
  head: () => ({
    meta: [
      { title: "Como funciona — Mente em Jogo" },
      { name: "description", content: "Entenda os 10 níveis, as semanas, o papel dos responsáveis e o Modo Fora da Tela do Mente em Jogo." },
      { property: "og:title", content: "Como funciona o Mente em Jogo" },
      { property: "og:description", content: "10 níveis, 4 semanas por nível e 5 brincadeiras por semana, conduzidas pelos responsáveis." },
    ],
  }),
  component: Page,
});

const STEPS = [
  ["Cadastre a criança", "Apenas um apelido e, se quiser, mês e ano de nascimento e interesses."],
  ["Escolha uma brincadeira", "Siga a trilha da semana ou explore a biblioteca com filtros."],
  ["Brinque fora da tela", "Veja materiais, preparação e passo a passo. Toque em Iniciar brincadeira para um roteiro simples."],
  ["Registre como foi", "Autonomia, interesse e uma anotação opcional. Sem notas, sem cronômetro, sem pressão."],
];

function Page() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-4xl font-extrabold">Como funciona</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          O programa tem 10 níveis, cada um com 4 semanas e 5 brincadeiras planejadas por semana. Os níveis são trilhas de desafio, não classificações de inteligência nem faixas etárias obrigatórias. Dá para repetir, voltar e escolher outros desafios.
        </p>
        <ol className="mt-10 space-y-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-3xl border bg-card p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground">{i + 1}</span>
              <div>
                <h2 className="text-xl font-bold">{t}</h2>
                <p className="text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-10 rounded-3xl bg-sun/30 p-6">
          <h2 className="text-xl font-bold">O papel do responsável</h2>
          <p className="mt-2">Você conduz, observa e celebra as tentativas. Os registros são observações informais, não avaliações clínicas.</p>
        </div>
        <Button asChild size="lg" className="mt-8 rounded-full"><Link to="/auth" search={{ modo: "cadastro" }}>Criar conta grátis</Link></Button>
      </div>
    </PublicLayout>
  );
}
