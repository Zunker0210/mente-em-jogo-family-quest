import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { levelsQuery, retryFailed } from "@/lib/content";
import { ErrorBox, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL, StatusBadge, type ContentStatus } from "@/components/status-badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/_authenticated/admin/niveis")({
  component: Page,
});

function StatusSelect({ value, onChange }: { value: ContentStatus; onChange: (v: ContentStatus) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as ContentStatus)}>
      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
      <SelectContent>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function Page() {
  const q = useQuery(levelsQuery);
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({});
  const retry = retryFailed(q);
  if (retry) return <ErrorBox message="Não foi possível carregar os níveis e semanas." onRetry={retry} />;
  if (q.isLoading) return <Loading />;

  const val = (id: string, k: string, fallback: string) => edits[id]?.[k] ?? fallback;
  const edit = (id: string, k: string, v: string) => setEdits({ ...edits, [id]: { ...edits[id], [k]: v } });

  async function save(table: "levels" | "weeks", id: string) {
    const patch = edits[id];
    if (!patch) return;
    const { error } = await supabase.from(table).update({ ...patch, updated_at: new Date().toISOString() } as never).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Salvo");
    setEdits((e) => ({ ...e, [id]: {} }));
    qc.invalidateQueries({ queryKey: ["levels"] });
  }

  return (
    <Accordion type="multiple" className="space-y-3">
      {(q.data ?? []).map((l) => (
        <AccordionItem key={l.id} value={l.id} className="rounded-3xl border bg-card px-4">
          <AccordionTrigger className="text-left">
            <span className="flex flex-1 items-center justify-between gap-3 pr-3">
              <span className="font-bold">Nível {l.number} · {l.title} <span className="text-sm font-normal text-muted-foreground">({l.publishedCount} publicadas)</span></span>
              <StatusBadge status={l.status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4">
            <div className="space-y-2">
              <Input value={val(l.id, "title", l.title)} onChange={(e) => edit(l.id, "title", e.target.value)} aria-label="Título do nível" />
              <Textarea value={val(l.id, "description", l.description)} onChange={(e) => edit(l.id, "description", e.target.value)} aria-label="Descrição" rows={2} />
              <Textarea value={val(l.id, "objectives", l.objectives)} onChange={(e) => edit(l.id, "objectives", e.target.value)} aria-label="Objetivos" rows={2} />
              <div className="flex gap-2">
                <StatusSelect value={val(l.id, "status", l.status) as ContentStatus} onChange={(v) => edit(l.id, "status", v)} />
                <Button className="rounded-full" onClick={() => save("levels", l.id)}>Salvar nível</Button>
              </div>
            </div>
            {l.weeks.map((w) => (
              <div key={w.id} className="space-y-2 rounded-2xl bg-muted p-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={val(w.id, "title", w.title)} onChange={(e) => edit(w.id, "title", e.target.value)} aria-label="Título da semana" className="bg-card" />
                  <StatusSelect value={val(w.id, "status", w.status) as ContentStatus} onChange={(v) => edit(w.id, "status", v)} />
                </div>
                <Input value={val(w.id, "objectives", w.objectives)} onChange={(e) => edit(w.id, "objectives", e.target.value)} aria-label="Objetivos da semana" className="bg-card" />
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => save("weeks", w.id)}>Salvar semana</Button>
              </div>
            ))}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
