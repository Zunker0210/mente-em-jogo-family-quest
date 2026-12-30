import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { skillsQuery } from "@/lib/content";
import { canPublishActivity, publishWarning, slugify } from "@/lib/rules";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ErrorBox, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminMedia } from "@/components/admin-media";
import { STATUS_LABEL, type ContentStatus } from "@/components/status-badge";

export const Route = createFileRoute("/_authenticated/admin/atividades/$id")({
  component: Page,
});

type F = {
  week_id: string; position: string; title: string; slug: string; description: string; objectives: string;
  recommended_development_stage: string; duration_minutes: string; materials: string; preparation: string;
  instructions: string; text_example: string; pedagogical_notes: string; practical_tips: string;
  simplified_variant: string; extra_challenge: string; safety_notes: string; status: ContentStatus; skills: string[];
};
const blank: F = {
  week_id: "", position: "1", title: "", slug: "", description: "", objectives: "", recommended_development_stage: "", duration_minutes: "10",
  materials: "", preparation: "", instructions: "", text_example: "", pedagogical_notes: "", practical_tips: "",
  simplified_variant: "", extra_challenge: "", safety_notes: "", status: "draft", skills: [],
};
function saveErrorMessage(msg?: string, code?: string) {
  if (code === "42501") return "Você não tem permissão para salvar atividades.";
  if (msg && ["22023", "23505", "PT409", "P0002", "P0001"].includes(code ?? "")) return msg;
  if (msg?.includes("Atividade incompleta")) return msg;
  return "Não foi possível salvar. Nenhuma alteração foi aplicada; tente novamente.";
}
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function Page() {
  const { id } = Route.useParams();
  // Cada atividade tem seu próprio formulário: rascunho e versão nunca passam de uma para outra.
  return <ActivityForm key={id} id={id} />;
}

function ActivityForm({ id }: { id: string }) {
  const isNew = id === "nova";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const skills = useQuery(skillsQuery);
  const weeks = useQuery({ queryKey: ["admin-weeks"], queryFn: async () => (await supabase.from("weeks").select("id, week_number, levels(number)").order("week_number")).data ?? [] });
  const act = useQuery({
    queryKey: ["admin-activity", id],
    enabled: !isNew,
    queryFn: async () => {
      const { data, error } = await supabase.from("activities").select("*, activity_skills(skill_id)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });
  const [f, setF] = useState<F>(blank);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const dirty = useRef(false);
  // Versão que está no formulário; é ela que o banco compara para acusar edição simultânea.
  const version = useRef<string | null>(null);

  useEffect(() => {
    const a = act.data;
    if (!a || dirty.current) return;
    version.current = a.updated_at;
    setF({
      week_id: a.week_id, position: String(a.position), title: a.title, slug: a.slug, description: a.description, objectives: a.objectives,
      recommended_development_stage: a.recommended_development_stage, duration_minutes: String(a.duration_minutes ?? ""),
      materials: a.materials.join("\n"), preparation: a.preparation, instructions: a.instructions.join("\n"), text_example: a.text_example,
      pedagogical_notes: a.pedagogical_notes, practical_tips: a.practical_tips.join("\n"), simplified_variant: a.simplified_variant,
      extra_challenge: a.extra_challenge, safety_notes: a.safety_notes, status: a.status, skills: a.activity_skills.map((s) => s.skill_id),
    });
  }, [act.data]);

  const edit = (patch: Partial<F>) => { dirty.current = true; setF({ ...f, ...patch }); };
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit({ [k]: e.target.value });

  async function save(confirmed = false) {
    if (!f.title.trim() || !f.week_id) { toast.error("Informe título e semana."); return; }
    const row = {
      week_id: f.week_id, position: Number(f.position), title: f.title.trim(), slug: f.slug.trim() || slugify(f.title),
      description: f.description, objectives: f.objectives, recommended_development_stage: f.recommended_development_stage,
      duration_minutes: f.duration_minutes ? Number(f.duration_minutes) : null, materials: lines(f.materials), preparation: f.preparation,
      instructions: lines(f.instructions), text_example: f.text_example, pedagogical_notes: f.pedagogical_notes, practical_tips: lines(f.practical_tips),
      simplified_variant: f.simplified_variant, extra_challenge: f.extra_challenge, safety_notes: f.safety_notes, status: f.status, sort_order: Number(f.position),
    };
    if (row.status === "published" && !canPublishActivity(row)) { toast.error("Para publicar, preencha descrição, objetivo, materiais e passo a passo."); return; }
    setBusy(true);
    // Changing to "published" without cover or video only asks for confirmation; it is never blocked.
    if (row.status === "published" && act.data?.status !== "published" && !confirmed) {
      const media = isNew ? { data: [], error: null } : await supabase.from("activity_media").select("is_cover, media_type").eq("activity_id", id);
      if (media.error) { setBusy(false); toast.error("Não foi possível conferir capa e vídeo. Tente novamente."); return; }
      const warning = publishWarning(media.data);
      if (warning) { setBusy(false); setConfirm(warning); return; }
    }
    const { error, data: aid } = await supabase.rpc("admin_save_activity", {
      p_id: isNew ? null : id,
      p_data: row,
      p_skill_ids: f.skills,
      p_expected_updated_at: version.current,
    } as never);
    if (error || !aid) { setBusy(false); toast.error(saveErrorMessage(error?.message, error?.code)); return; }
    toast.success("Atividade salva");
    // Os campos seguem travados até a releitura, para ela não apagar uma edição seguinte.
    dirty.current = false;
    await qc.invalidateQueries();
    setBusy(false);
    if (isNew) navigate({ to: "/admin/atividades/$id", params: { id: aid as string } });
    else if (qc.getQueryState(["admin-activity", id])?.status === "error") toast.error("A atividade foi salva, mas a tela não atualizou. Recarregue a página antes de continuar.");
  }

  if (!isNew && act.isPending) return <Loading />;
  // Sem a atividade atual não há formulário: salvar aqui sobrescreveria sem checar edição simultânea.
  if (!isNew && !act.data)
    return (
      <div className="space-y-3">
        <ErrorBox message="Não foi possível carregar esta atividade." />
        <Button variant="outline" className="rounded-full" disabled={act.isFetching} onClick={() => void act.refetch()}>Tentar novamente</Button>
      </div>
    );

  const T = ({ k, label, rows = 3, hint }: { k: keyof F; label: string; rows?: number; hint?: string }) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Textarea id={k} rows={rows} value={f[k] as string} onChange={set(k)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      <Link to="/admin/atividades" className="inline-flex items-center gap-1 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Atividades</Link>
      <fieldset disabled={busy} className="grid min-w-0 gap-5 rounded-3xl border bg-card p-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2"><Label htmlFor="title">Nome</Label><Input id="title" value={f.title} onChange={set("title")} /></div>
        <div className="space-y-1.5">
          <Label>Semana</Label>
          <Select value={f.week_id} onValueChange={(v) => edit({ week_id: v })}>
            <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
            <SelectContent>{(weeks.data ?? []).map((w) => <SelectItem key={w.id} value={w.id}>Nível {w.levels?.number} · Semana {w.week_number}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label htmlFor="pos">Posição (1–5)</Label><Input id="pos" type="number" min={1} max={10} value={f.position} onChange={set("position")} /></div>
          <div className="space-y-1.5"><Label htmlFor="dur">Duração (min)</Label><Input id="dur" type="number" min={1} max={120} value={f.duration_minutes} onChange={set("duration_minutes")} /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="slug">Endereço (slug)</Label><Input id="slug" value={f.slug} onChange={set("slug")} placeholder={slugify(f.title)} /></div>
        <div className="space-y-1.5"><Label htmlFor="stage">Etapa de desenvolvimento sugerida</Label><Input id="stage" value={f.recommended_development_stage} onChange={set("recommended_development_stage")} /></div>
        <div className="md:col-span-2">{T({ k: "description", label: "Descrição" })}</div>
        <div className="md:col-span-2">{T({ k: "objectives", label: "Objetivo cognitivo", rows: 2 })}</div>
        {T({ k: "materials", label: "Materiais", rows: 5, hint: "Um por linha" })}
        {T({ k: "instructions", label: "Passo a passo", rows: 5, hint: "Um passo por linha" })}
        <div className="md:col-span-2">{T({ k: "preparation", label: "Preparação", rows: 2 })}</div>
        {T({ k: "text_example", label: "Exemplo textual" })}
        {T({ k: "pedagogical_notes", label: "Orientações pedagógicas" })}
        {T({ k: "practical_tips", label: "Dicas práticas", hint: "Uma por linha" })}
        {T({ k: "safety_notes", label: "Cuidados de segurança" })}
        {T({ k: "simplified_variant", label: "Versão simplificada" })}
        {T({ k: "extra_challenge", label: "Desafio extra" })}
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm font-semibold">Habilidades</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {(skills.data ?? []).map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={f.skills.includes(s.id)} onCheckedChange={(c) => edit({ skills: c ? [...f.skills, s.id] : f.skills.filter((x) => x !== s.id) })} />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>
      {!isNew && <AdminMedia activityId={id} steps={act.data?.instructions ?? []} />}
      <div className="sticky bottom-20 flex flex-wrap items-center gap-3 rounded-3xl border bg-card p-4 shadow-soft md:bottom-4">
        <Select value={f.status} disabled={busy} onValueChange={(v) => edit({ status: v as ContentStatus })}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <Button className="rounded-full" onClick={() => save()} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
        {!isNew && f.status === "published" && <Button asChild variant="outline" className="rounded-full"><Link to="/atividades/$slug" params={{ slug: f.slug }}>Ver como responsável</Link></Button>}
      </div>
      <AlertDialog open={confirm !== null} onOpenChange={(o) => { if (!o) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publicar atividade incompleta?</AlertDialogTitle>
            <AlertDialogDescription>{confirm}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirm(null); void save(true); }}>Continuar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
