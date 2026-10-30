import { Link } from "@tanstack/react-router";
import { Clock, Hand, Heart, CheckCircle2 } from "lucide-react";
import type { ActivityRow } from "@/lib/content";
import { cn } from "@/lib/utils";

const TONES = ["bg-sky", "bg-accent", "bg-sun/30", "bg-coral/20", "bg-muted"];

export function ActivityCard({ a, favorite, done }: { a: ActivityRow; favorite?: boolean; done?: boolean }) {
  const tone = TONES[(a.position - 1) % TONES.length];
  return (
    <Link
      to="/atividades/$slug"
      params={{ slug: a.slug }}
      className="group flex flex-col overflow-hidden rounded-3xl border bg-card transition hover:-translate-y-0.5 hover:shadow-soft focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className={cn("relative flex h-24 items-end p-4", tone)}>
        <span className="font-display text-4xl font-extrabold text-foreground/20">{a.position}</span>
        <div className="absolute right-3 top-3 flex gap-1.5">
          {done && <CheckCircle2 className="h-5 w-5 text-mint" aria-label="Já realizada" />}
          {favorite && <Heart className="h-5 w-5 fill-coral text-coral" aria-label="Favorita" />}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold text-muted-foreground">
          Nível {a.weeks.levels.number} · Semana {a.weeks.week_number}
        </p>
        <h3 className="mt-1 text-lg font-bold leading-tight">{a.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.objectives}</p>
        <div className="mt-auto flex items-center gap-3 pt-3 text-xs font-semibold text-muted-foreground">
          {a.duration_minutes && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{a.duration_minutes} min</span>}
          {a.has_physical_mode && <span className="flex items-center gap-1"><Hand className="h-3.5 w-3.5" />Fora da tela</span>}
        </div>
      </div>
    </Link>
  );
}
