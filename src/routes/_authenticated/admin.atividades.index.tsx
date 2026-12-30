import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { retryFailed } from "@/lib/content";
import { ErrorBox, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL, StatusBadge } from "@/components/status-badge";
import { activityChecklist, isPublishedIncomplete } from "@/lib/rules";
import { cn } from "@/lib/utils";

const INCOMPLETE = "incompletas";

function Mark({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", ok ? "bg-mint text-mint-foreground" : "bg-muted text-muted-foreground")}>{children}</span>;
}

export const Route = createFileRoute("/_authenticated/admin/atividades/")({
  component: Page,
});

function Page() {
  const [status, setStatus] = useState("todos");
  const [text, setText] = useState("");
  const q = useQuery({
    queryKey: ["admin-activities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("activities").select("id, title, status, position, weeks!inner(week_number, levels!inner(number)), activity_media(is_cover, media_type), activity_skills(skill_id)");
      if (error) throw error;
      return data.sort((a, b) => a.weeks.week_number - b.weeks.week_number || a.position - b.position);
    },
  });
  const retry = retryFailed(q);
  if (retry) return <ErrorBox message="Não foi possível carregar as atividades." onRetry={retry} />;
  if (q.isLoading) return <Loading />;
  const list = (q.data ?? []).filter((a) => (status === "todos" || (status === INCOMPLETE ? isPublishedIncomplete(a.status, a.activity_media) : a.status === status)) && a.title.toLowerCase().includes(text.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Buscar" value={text} onChange={(e) => setText(e.target.value)} className="bg-card" />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="bg-card sm:w-60"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            <SelectItem value={INCOMPLETE}>Publicadas incompletas</SelectItem>
          </SelectContent>
        </Select>
        <Button asChild className="rounded-full"><Link to="/admin/atividades/$id" params={{ id: "nova" }}><Plus className="h-4 w-4" /> Nova atividade</Link></Button>
      </div>
      <p className="text-sm text-muted-foreground">{list.length} atividades{status === INCOMPLETE && list.length === 0 ? " — nenhuma publicada sem capa ou sem vídeo" : ""}</p>
      <div className="overflow-hidden rounded-3xl border bg-card">
        <ul className="divide-y">
          {list.map((a) => {
            const c = activityChecklist(a.activity_media, a.activity_skills.length);
            return (
              <li key={a.id}>
                <Link to="/admin/atividades/$id" params={{ id: a.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="text-xs text-muted-foreground">N{a.weeks.levels.number} · S{a.weeks.week_number} · #{a.position}</span>
                    <span className="block truncate font-semibold">{a.title}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      <Mark ok={c.hasCover}>Capa: {c.hasCover ? "sim" : "não"}</Mark>
                      <Mark ok={c.gallery > 0}>Galeria: {c.gallery}</Mark>
                      <Mark ok={c.hasVideo}>Vídeo: {c.hasVideo ? "sim" : "não"}</Mark>
                      <Mark ok={c.skills > 0}>Habilidades: {c.skills}</Mark>
                    </span>
                  </span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
