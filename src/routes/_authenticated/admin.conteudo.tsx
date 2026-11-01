import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SafeMarkdown } from "@/components/markdown";

export const Route = createFileRoute("/_authenticated/admin/conteudo")({
  component: Page,
});

type Doc = { title: string; body: string; version?: string; format?: string };

function Editor({ k, initial }: { k: string; initial: Doc }) {
  const qc = useQueryClient();
  const [d, setD] = useState(initial);
  const [preview, setPreview] = useState(false);
  useEffect(() => setD(initial), [initial]);
  async function save() {
    const value = { ...d, format: "markdown" };
    const { error } = await supabase.from("site_settings").upsert({ key: k, value_json: value, updated_at: new Date().toISOString() });
    if (error) { toast.error(error.message); return; }
    toast.success("Página atualizada");
    qc.invalidateQueries({ queryKey: ["site_settings"] });
  }
  return (
    <section className="space-y-3 rounded-3xl border bg-card p-5">
      <div className="space-y-1.5"><Label htmlFor={`${k}-t`}>Título (aparece como título principal)</Label>
        <Input id={`${k}-t`} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor={`${k}-v`}>Versão vigente</Label>
        <Input id={`${k}-v`} value={d.version ?? ""} onChange={(e) => setD({ ...d, version: e.target.value })} placeholder="ex.: 2026-10-30" />
        <p className="text-xs text-muted-foreground">Ao mudar a versão dos Termos, os responsáveis serão convidados a aceitar a nova versão.</p></div>
      <div className="flex gap-2">
        <Button size="sm" variant={preview ? "outline" : "default"} className="rounded-full" onClick={() => setPreview(false)}>Editar</Button>
        <Button size="sm" variant={preview ? "default" : "outline"} className="rounded-full" onClick={() => setPreview(true)}>Pré-visualizar</Button>
      </div>
      {preview ? (
        <div className="max-h-[32rem] overflow-auto rounded-2xl border bg-background p-4">
          <h1 className="text-3xl font-extrabold">{d.title}</h1>
          <SafeMarkdown>{d.body}</SafeMarkdown>
        </div>
      ) : (
        <>
          <Textarea rows={18} className="font-mono text-sm" value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} aria-label="Texto em Markdown" />
          <p className="text-xs text-muted-foreground">Markdown: ## seção, ### subseção, **negrito**, - lista, [texto](https://…), --- separador. HTML não é exibido.</p>
        </>
      )}
      <Button className="rounded-full" onClick={save}>Salvar</Button>
    </section>
  );
}

function Page() {
  const q = useQuery({ queryKey: ["site_settings_all"], queryFn: async () => (await supabase.from("site_settings").select("*").in("key", ["terms", "privacy"])).data ?? [] });
  if (q.isLoading) return <Loading />;
  const get = (k: string) => (q.data?.find((s) => s.key === k)?.value_json as Doc) ?? { title: "", body: "" };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div><h2 className="mb-2 text-xl font-bold">Termos de uso</h2><Editor k="terms" initial={get("terms")} /></div>
      <div><h2 className="mb-2 text-xl font-bold">Política de privacidade</h2><Editor k="privacy" initial={get("privacy")} /></div>
    </div>
  );
}
