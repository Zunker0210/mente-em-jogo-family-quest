import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Hand, MonitorSmartphone, Heart, Sparkles, ShieldCheck, Footprints } from "lucide-react";
import { PublicLayout } from "@/components/public-layout";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlansGrid } from "@/components/plans-grid";
import { supabase } from "@/integrations/supabase/client";
import hero from "@/assets/hero-brincadeira.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mente em Jogo — Aprender brincando. Descobrir pensando." },
      { name: "description", content: "Brincadeiras e jogos que estimulam memória, atenção e raciocínio de crianças a partir dos 3 anos, com acompanhamento dos pais." },
      { property: "og:title", content: "Mente em Jogo — Aprender brincando" },
      { property: "og:description", content: "Uma jornada de 10 níveis com brincadeiras fora da tela para pais e crianças." },
    ],
  }),
  component: Index,
});

const EXEMPLOS = [
  { t: "O que desapareceu?", d: "Três objetos, olhos fechados, um some. Qual foi?", c: "bg-sky" },
  { t: "Caça às cores", d: "Uma cor, uma cesta e a casa inteira para explorar.", c: "bg-accent" },
  { t: "Ponte para o carrinho", d: "Como fazer o carrinho atravessar o rio?", c: "bg-muted" },
];

const FAQ = [
  ["Para qual idade é?", "As atividades começam com propostas acessíveis a crianças de aproximadamente 3 anos e evoluem gradualmente, respeitando o ritmo de cada uma."],
  ["É um teste ou tratamento?", "Não. São brincadeiras de estímulo. Não fazemos diagnóstico, não medimos inteligência e não prometemos resultados clínicos."],
  ["Preciso de telas?", "Não. Todas as atividades têm o Modo Fora da Tela, com materiais simples de casa."],
  ["A criança tem login próprio?", "Não. A conta é do responsável, que cadastra o perfil da criança apenas com um apelido."],
] as const;

function Index() {
  const { data: levels } = useQuery({
    queryKey: ["public-levels"],
    queryFn: async () => (await supabase.from("levels").select("number,title,objectives").order("number")).data ?? [],
  });
  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-sun/30 px-3 py-1 text-sm font-semibold">
            <Sparkles className="h-4 w-4" /> Para pais e responsáveis
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight md:text-6xl">
            Aprender brincando. <span className="text-primary">Descobrir pensando.</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Brincadeiras simples, com materiais de casa, para estimular memória, atenção e raciocínio. Você conduz, a criança descobre.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-8"><Link to="/auth" search={{ modo: "cadastro" }}>Começar grátis</Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link to="/como-funciona">Como funciona</Link></Button>
          </div>
        </div>
        <img src={hero} alt="Adulto e criança brincando com blocos coloridos no tapete" className="w-full rounded-3xl shadow-soft" width={1280} height={960} />
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { i: Heart, t: "Vínculo", d: "Momentos de brincadeira de verdade entre adulto e criança." },
            { i: Footprints, t: "Progressão gentil", d: "10 níveis, 4 semanas cada, sem pressa e sem competição." },
            { i: ShieldCheck, t: "Privacidade", d: "Só um apelido. Nada de fotos ou dados desnecessários." },
          ].map((b) => (
            <div key={b.t} className="rounded-3xl border bg-card p-6">
              <b.i className="h-7 w-7 text-primary" />
              <h3 className="mt-3 text-xl font-bold">{b.t}</h3>
              <p className="mt-1 text-muted-foreground">{b.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-3xl font-bold">Dois jeitos de brincar</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl bg-mint p-8 text-mint-foreground">
            <Hand className="h-8 w-8" />
            <h3 className="mt-3 text-2xl font-bold">Modo Fora da Tela</h3>
            <p className="mt-2">Ficha completa com materiais, preparação e passo a passo. Você lê, reúne as coisas e brinca junto.</p>
          </div>
          <div className="rounded-3xl border-2 border-dashed bg-card p-8">
            <MonitorSmartphone className="h-8 w-8 text-primary" />
            <h3 className="mt-3 text-2xl font-bold">Modo Interativo <span className="text-sm font-semibold text-muted-foreground">(em breve)</span></h3>
            <p className="mt-2 text-muted-foreground">Versões digitais de algumas brincadeiras, com acompanhamento adulto. Chegam na próxima etapa.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-3xl font-bold">A jornada dos 10 níveis</h2>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(levels ?? []).map((l) => (
            <li key={l.number} className="rounded-2xl border bg-card p-4">
              <span className="font-display text-2xl font-extrabold text-primary">{l.number}</span>
              <p className="font-bold leading-tight">{l.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{l.objectives}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-3xl font-bold">Algumas brincadeiras</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {EXEMPLOS.map((e) => (
            <div key={e.t} className={`rounded-3xl p-6 ${e.c}`}>
              <h3 className="text-xl font-bold">{e.t}</h3>
              <p className="mt-1 text-muted-foreground">{e.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-3xl font-bold">Planos</h2>
        <div className="mt-6"><PlansGrid /></div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-10">
        <h2 className="text-3xl font-bold">Perguntas frequentes</h2>
        <Accordion type="single" collapsible className="mt-4">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger className="text-left text-base">{q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </PublicLayout>
  );
}
