import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock, Heart, Printer, ShieldAlert, Lightbulb, Package, ListChecks, Sparkles, Feather, Rocket, ArrowLeft, Hand, MonitorSmartphone, Lock } from "lucide-react";
import { activityBySlugQuery, retryFailed, sessionsQuery } from "@/lib/content";
import { useSelectedChild } from "@/lib/children";
import { personalizeActivity } from "@/lib/personalize";
import { coverOf, generalMedia, mediaForStep, useActivityMedia, videoRef } from "@/lib/media";
import { VideoDemo } from "@/components/video-demo";
import { ZoomableImage } from "@/components/zoomable-image";
import { useFavorites } from "@/lib/use-favorite";
import { COMPLETION_LABEL } from "@/lib/rules";
import { ErrorBox, Loading, Empty, NeedChild } from "@/components/states";
import { Button } from "@/components/ui/button";
import { RegisterSessionDialog } from "@/components/register-session";
import type { ReactNode } from "react";

export const Route = createFileRoute("/_authenticated/atividades/$slug")({
  head: () => ({ meta: [{ title: "Atividade — Mente em Jogo" }, { name: "description", content: "Ficha completa da brincadeira." }] }),
  component: Page,
});

function Block({ icon: Icon, title, children, tone = "bg-card" }: { icon: typeof Clock; title: string; children: ReactNode; tone?: string }) {
  return (
    <section className={`rounded-3xl border p-5 ${tone} print:break-inside-avoid print:border-0 print:p-0`}>
      <h2 className="mb-2 flex items-center gap-2 text-xl font-bold"><Icon className="h-5 w-5 text-primary print:hidden" /> {title}</h2>
      {children}
    </section>
  );
}

function Page() {
  const { slug } = Route.useParams();
  const q = useQuery(activityBySlugQuery(slug));
  const { child, query: kids } = useSelectedChild();
  const { favorites, toggle, query: favs } = useFavorites(child?.id);
  const sessions = useQuery(sessionsQuery(child?.id));
  const media = useActivityMedia(q.data?.id);
  const retry = retryFailed(q);
  if (retry) return <ErrorBox message="Não foi possível carregar esta atividade." onRetry={retry} />;
  const retryPart = retryFailed(kids, sessions, favs, media);
  if (q.isLoading) return <Loading />;
  const a = q.data ? personalizeActivity(q.data, child?.nickname) : null;
  if (!a)
    return (
      <Empty title="Atividade indisponível" action={<Button asChild className="rounded-full"><Link to="/assinatura">Ver planos</Link></Button>}>
        <Lock className="mx-auto mb-2 h-6 w-6" />Esta brincadeira não existe, ainda não foi publicada ou faz parte do plano Premium.
      </Empty>
    );
  const images = (media.data?.images ?? []).filter((m) => m.url);
  const videos = media.data?.videos ?? [];
  const cover = coverOf(images);
  const gallery = [...generalMedia(images, a.instructions.length), ...images.filter((m) => m.step_index !== null && m.step_index < a.instructions.length)].filter((m) => m.id !== cover?.id && m.url);
  const fav = favorites.has(a.id);
  const history = (sessions.data ?? []).filter((s) => s.activity_id === a.id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/jornada/$numero" params={{ numero: String(a.weeks.levels.number) }} className="no-print inline-flex items-center gap-1 text-sm font-bold text-primary">
        <ArrowLeft className="h-4 w-4" /> Nível {a.weeks.levels.number} · {a.weeks.levels.title}
      </Link>
      <header className="rounded-3xl bg-sky p-6 print:bg-transparent print:p-0">
        <p className="text-sm font-semibold text-muted-foreground">Nível {a.weeks.levels.number} · Semana {a.weeks.week_number} · Atividade {a.position}</p>
        <h1 className="mt-1 text-4xl font-extrabold">{a.title}</h1>
        <p className="mt-2 text-lg">{a.description}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
          {a.duration_minutes && <span className="flex items-center gap-1 rounded-full bg-background px-3 py-1"><Clock className="h-4 w-4" /> ~{a.duration_minutes} min</span>}
          <span className="rounded-full bg-background px-3 py-1">{a.recommended_development_stage}</span>
          {a.activity_skills.map((s) => s.skills && <span key={s.skills.key} className="rounded-full bg-accent px-3 py-1 text-accent-foreground">{s.skills.name}</span>)}
        </div>
      </header>
      {cover?.url && (
        <figure>
          <ZoomableImage src={cover.url} alt={cover.alt_text} caption={cover.caption} lazy={false} className="rounded-3xl" imgClassName="max-h-[260px] w-auto sm:max-h-[340px]" />
          {cover.caption && <figcaption className="mt-1 text-sm text-muted-foreground">{cover.caption}</figcaption>}
        </figure>
      )}

      <div className="no-print grid gap-3 sm:grid-cols-2">
        <Link to="/brincar/$slug" params={{ slug: a.slug }} className="flex items-center gap-3 rounded-3xl bg-mint p-5 text-mint-foreground transition hover:opacity-95">
          <Hand className="h-8 w-8" />
          <div><p className="text-xl font-bold">Fora da Tela</p><p className="text-sm">Iniciar brincadeira com roteiro simples</p></div>
        </Link>
        <div className="flex items-center gap-3 rounded-3xl border-2 border-dashed p-5 text-muted-foreground">
          <MonitorSmartphone className="h-8 w-8" />
          <div><p className="text-xl font-bold">Modo Interativo</p><p className="text-sm">Ainda não disponível para esta atividade</p></div>
        </div>
      </div>

      {retryPart && <div className="no-print"><ErrorBox message="Parte desta ficha não carregou (perfil, registros, favoritos ou imagens)." onRetry={retryPart} /></div>}
      <div className="no-print flex flex-wrap gap-2">
        {child ? (
          <>
            <RegisterSessionDialog childId={child.id} childName={child.nickname} activityId={a.id} trigger={<Button className="rounded-full">Registrar realização</Button>} />
            <Button variant="outline" className="rounded-full" disabled={!favs.data} onClick={() => toggle.mutate(a.id)} aria-pressed={fav}>
              <Heart className={fav ? "h-4 w-4 fill-coral text-coral" : "h-4 w-4"} /> {fav ? "Favorita" : "Favoritar"}
            </Button>
          </>
        ) : null}
        <Button variant="ghost" className="rounded-full" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimir</Button>
      </div>
      {kids.data && !child && <div className="no-print"><NeedChild /></div>}

      <Block icon={Sparkles} title="Objetivo"><p>{a.objectives}</p></Block>
      <Block icon={Package} title="Materiais">
        <ul className="list-inside list-disc space-y-1">{a.materials.map((m) => <li key={m}>{m}</li>)}</ul>
      </Block>
      <Block icon={ListChecks} title="Preparação"><p>{a.preparation}</p></Block>
      <Block icon={ListChecks} title="Passo a passo">
        <ol className="space-y-3">
          {a.instructions.map((s, i) => (
            <li key={i} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span><div className="pt-0.5"><span>{s}</span>{(() => { const m = mediaForStep(images, i, a.instructions.length); return m ? <img src={m.url} alt={m.alt_text} loading="lazy" className="mt-2 h-auto max-h-64 max-w-full rounded-2xl object-contain" /> : null; })()}</div></li>
          ))}
        </ol>
      </Block>
      {(gallery.length > 0 || videos.length > 0) && (
        <Block icon={Sparkles} title="Veja como fazer">
          {gallery.length > 0 && <div className="space-y-4">
            {gallery.map((m) => (
              <figure key={m.id} className="break-inside-avoid"><ZoomableImage src={m.url!} alt={m.alt_text} caption={m.caption} /><figcaption className="mt-1 text-sm text-muted-foreground">{m.step_index !== null && m.step_index < a.instructions.length ? `Passo ${m.step_index + 1} · ` : ""}{m.caption || m.alt_text}</figcaption></figure>
            ))}
          </div>}
          {videos.length > 0 && <div className="mt-3 space-y-3">{videos.map((v) => { const r = videoRef(v); return r ? <VideoDemo key={v.id} video={r} title={v.caption} /> : null; })}</div>}
        </Block>
      )}
      {a.text_example && <Block icon={Sparkles} title="Exemplo" tone="bg-sun/20"><p className="italic">{a.text_example}</p></Block>}
      {a.pedagogical_notes && <Block icon={Lightbulb} title="Orientações pedagógicas"><p>{a.pedagogical_notes}</p></Block>}
      {a.practical_tips.length > 0 && (
        <Block icon={Lightbulb} title="Dicas práticas"><ul className="list-inside list-disc space-y-1">{a.practical_tips.map((t) => <li key={t}>{t}</li>)}</ul></Block>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {a.simplified_variant && <Block icon={Feather} title="Versão simplificada" tone="bg-accent"><p>{a.simplified_variant}</p></Block>}
        {a.extra_challenge && <Block icon={Rocket} title="Desafio extra" tone="bg-sky"><p>{a.extra_challenge}</p></Block>}
      </div>
      {a.safety_notes && <Block icon={ShieldAlert} title="Cuidados de segurança" tone="bg-coral/15"><p>{a.safety_notes} Sempre com supervisão de um adulto.</p></Block>}

      {history.length > 0 && (
        <section className="no-print rounded-3xl border bg-card p-5">
          <h2 className="mb-3 text-xl font-bold">Registros de {child?.nickname}</h2>
          <ul className="space-y-3">
            {history.map((s) => (
              <li key={s.id} className="rounded-2xl bg-muted p-3 text-sm">
                <p className="font-bold">{new Date(s.completed_at).toLocaleDateString("pt-BR")} · {COMPLETION_LABEL[s.completion_status]}</p>
                {s.notes && <p className="mt-1">{s.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
