import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { activityBySlugQuery, retryFailed } from "@/lib/content";
import { useSelectedChild } from "@/lib/children";
import { personalizeActivity } from "@/lib/personalize";
import { mediaForStep, useActivityMedia } from "@/lib/media";
import { ErrorBox, Loading, Empty } from "@/components/states";
import { Button } from "@/components/ui/button";
import { RegisterSessionDialog } from "@/components/register-session";

export const Route = createFileRoute("/_authenticated/brincar/$slug")({
  head: () => ({ meta: [{ title: "Hora de brincar — Mente em Jogo" }, { name: "description", content: "Roteiro simplificado da brincadeira." }] }),
  component: Page,
});

function Page() {
  const { slug } = Route.useParams();
  const q = useQuery(activityBySlugQuery(slug));
  const { child, query: kids } = useSelectedChild();
  const navigate = useNavigate();
  const [step, setStep] = useState(-1);
  const media = useActivityMedia(q.data?.id);
  const retry = retryFailed(q);
  if (retry) return <ErrorBox message="Não foi possível carregar esta atividade." onRetry={retry} />;
  const retryChild = retryFailed(kids);
  if (q.isLoading) return <Loading />;
  const a = q.data ? personalizeActivity(q.data, child?.nickname) : null;
  if (!a) return <Empty title="Atividade indisponível" />;
  const total = a.instructions.length;
  const finished = step >= total;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col">
      <div className="flex items-center justify-between">
        <Link to="/atividades/$slug" params={{ slug }} className="inline-flex items-center gap-1 text-sm font-bold text-primary"><X className="h-4 w-4" /> Sair</Link>
        <span className="text-sm font-semibold text-muted-foreground">{step < 0 ? "Antes de começar" : finished ? "Fim!" : `Passo ${step + 1} de ${total}`}</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {a.instructions.map((_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i <= step ? "bg-mint" : "bg-muted"}`} />)}
      </div>

      <div className="flex flex-1 flex-col justify-center py-10">
        {step < 0 ? (
          <div className="space-y-5">
            <h1 className="text-4xl font-extrabold">{a.title}</h1>
            <div className="rounded-3xl bg-sun/25 p-5">
              <h2 className="text-lg font-bold">Separe os materiais</h2>
              <ul className="mt-2 space-y-1">{a.materials.map((m) => <li key={m} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-mint" />{m}</li>)}</ul>
            </div>
            <p className="text-lg"><strong>Preparação:</strong> {a.preparation}</p>
          </div>
        ) : finished ? (
          <div className="space-y-4 text-center">
            <p className="font-display text-6xl">🎉</p>
            <h1 className="text-4xl font-extrabold">Brincadeira concluída!</h1>
            <p className="text-lg text-muted-foreground">Cada tentativa vale. Quer registrar como foi?</p>
            {retryChild && <ErrorBox message="Não foi possível carregar o perfil da criança." onRetry={retryChild} />}
            {child && (
              <RegisterSessionDialog
                childId={child.id}
                childName={child.nickname}
                activityId={a.id}
                onDone={() => navigate({ to: "/atividades/$slug", params: { slug } })}
                trigger={<Button size="lg" className="rounded-full px-10">Registrar experiência</Button>}
              />
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {(() => { const m = mediaForStep((media.data?.images ?? []).filter((i) => i.url), step, total); return m ? <img src={m.url} alt={m.alt_text} className="mx-auto h-auto max-h-80 max-w-full rounded-3xl object-contain" /> : null; })()}
            <p className="text-center font-display text-3xl font-bold leading-snug md:text-4xl" aria-live="polite">{a.instructions[step]}</p>
          </div>
        )}
      </div>

      <div className="flex gap-3 pb-4">
        <Button variant="outline" size="lg" className="h-16 flex-1 rounded-full text-lg" onClick={() => setStep((s) => Math.max(-1, s - 1))} disabled={step < 0}>
          <ArrowLeft className="h-5 w-5" /> Voltar
        </Button>
        {!finished && (
          <Button size="lg" className="h-16 flex-1 rounded-full text-lg" onClick={() => setStep((s) => s + 1)}>
            {step < 0 ? "Começar" : step === total - 1 ? "Terminar" : "Próximo"} <ArrowRight className="h-5 w-5" />
          </Button>
        )}
      </div>
    </div>
  );
}
