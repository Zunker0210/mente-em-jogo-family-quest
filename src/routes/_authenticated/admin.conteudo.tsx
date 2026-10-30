import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/conteudo")({
  component: Page,
});

type Doc = { title: string; body: string };

function Editor({ k, initial }: { k: string; initial: Doc }) {
  const [d, setD] = useState(initial);
  useEffect(() => setD(initial), [initial]);
  async function save() {
    const { error } = await supabase.from("site_settings").upsert({ key: k, value_json: d, updated_at: new Date().toISOString() });
    if (error) { toast.error(error.message); return; }
    toast.success("Página atualizada");
  }
  return (
    <section className="space-y-2 rounded-3xl border bg-card p-5">
      <Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} aria-label="Título" />
      <Textarea rows={10} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} aria-label="Texto" />
      <Button className="rounded-full" onClick={save}>Salvar</Button>
    </section>
  );
}

function Page() {
  const q = useQuery({ queryKey: ["site_settings_all"], queryFn: async () => (await supabase.from("site_settings").select("*")).data ?? [] });
  if (q.isLoading) return <Loading />;
  const get = (k: string) => (q.data?.find((s) => s.key === k)?.value_json as Doc) ?? { title: "", body: "" };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div><h2 className="mb-2 text-xl font-bold">Termos de uso</h2><Editor k="terms" initial={get("terms")} /></div>
      <div><h2 className="mb-2 text-xl font-bold">Política de privacidade</h2><Editor k="privacy" initial={get("privacy")} /></div>
    </div>
  );
}
