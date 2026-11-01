import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MEDIA_BUCKET, useActivityMedia } from "@/lib/media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function AdminMedia({ activityId, steps }: { activityId: string; steps: string[] }) {
  const qc = useQueryClient();
  const media = useActivityMedia(activityId);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [step, setStep] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["activity-media", activityId] });

  async function upload() {
    if (!file) { toast.error("Escolha uma imagem."); return; }
    if (!TYPES.includes(file.type)) { toast.error("Use JPG, PNG ou WebP."); return; }
    if (file.size > MAX_BYTES) { toast.error("A imagem deve ter até 5 MB."); return; }
    if (!alt.trim()) { toast.error("Descreva a imagem (texto alternativo)."); return; }
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${activityId}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) { setBusy(false); toast.error("Falha no envio: " + up.error.message); return; }
    const { error } = await supabase.from("activity_media").insert({
      activity_id: activityId, media_type: "image", storage_path: path, alt_text: alt.trim().slice(0, 300),
      step_index: step === "" ? null : Number(step), sort_order: (media.data?.length ?? 0) + 1,
    });
    if (error) { await supabase.storage.from(MEDIA_BUCKET).remove([path]); toast.error(error.message); }
    else { toast.success("Imagem adicionada"); setFile(null); setAlt(""); setStep(""); }
    setBusy(false);
    refresh();
  }

  async function changeStep(id: string, v: string) {
    const { error } = await supabase.from("activity_media").update({ step_index: v === "" ? null : Number(v) }).eq("id", id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function remove(id: string, path: string | null) {
    const { error } = await supabase.from("activity_media").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    if (path) await supabase.storage.from(MEDIA_BUCKET).remove([path]);
    refresh();
  }

  const StepSelect = ({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) => (
    <select id={id} className="h-10 w-full rounded-md border bg-background px-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Imagem geral (galeria)</option>
      {steps.map((s, i) => <option key={i} value={i}>Passo {i + 1}: {s.slice(0, 50)}</option>)}
    </select>
  );

  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5">
      <div>
        <h2 className="text-xl font-bold">Imagens (opcionais)</h2>
        <p className="text-sm text-muted-foreground">Imagens ficam privadas e só aparecem para quem pode ver a atividade. Se reordenar os passos, confira a qual passo cada imagem está ligada.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {(media.data ?? []).map((m) => (
          <li key={m.id} className="space-y-2 rounded-2xl border p-3">
            <img src={m.url} alt={m.alt_text} className="aspect-video w-full rounded-xl object-cover" />
            <p className="text-sm">{m.alt_text}</p>
            <StepSelect value={m.step_index === null || m.step_index >= steps.length ? "" : String(m.step_index)} onChange={(v) => changeStep(m.id, v)} />
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(m.id, m.storage_path)}><Trash2 className="h-4 w-4" /> Remover</Button>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="mfile">Arquivo (JPG, PNG, WebP até 5 MB)</Label>
          <Input id="mfile" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div className="space-y-1.5"><Label htmlFor="malt">Descrição da imagem</Label><Input id="malt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} /></div>
        <div className="space-y-1.5"><Label htmlFor="mstep">Vincular a</Label><StepSelect id="mstep" value={step} onChange={setStep} /></div>
      </div>
      <Button className="rounded-full" onClick={upload} disabled={busy}>{busy ? "Enviando…" : "Adicionar imagem"}</Button>
    </section>
  );
}
