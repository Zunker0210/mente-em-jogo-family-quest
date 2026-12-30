import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MEDIA_BUCKET, useActivityMedia, type MediaItem } from "@/lib/media";
import { retryFailed } from "@/lib/content";
import { parseVideoUrl } from "@/lib/video";
import { detectImage } from "@/lib/image-validate";
import { uploadActivityImage } from "@/lib/media.functions";
import { useServerFn } from "@tanstack/react-start";
import { ErrorBox } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function AdminMedia({ activityId, steps }: { activityId: string; steps: string[] }) {
  const qc = useQueryClient();
  const uploadFn = useServerFn(uploadActivityImage);
  const media = useActivityMedia(activityId);
  const images = media.data?.images ?? [];
  const videos = media.data?.videos ?? [];
  const all = [...images, ...videos].sort((a, b) => a.sort_order - b.sort_order);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [step, setStep] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["activity-media", activityId] });
  const nextOrder = all.reduce((m, x) => Math.max(m, x.sort_order), 0) + 1;

  async function upload() {
    if (!file) { toast.error("Escolha uma imagem."); return; }
    const ext = TYPES[file.type];
    if (!ext) { toast.error("Use JPG, PNG ou WebP."); return; }
    if (file.size > MAX_BYTES) { toast.error("A imagem deve ter até 5 MB."); return; }
    if (!alt.trim()) { toast.error("Descreva a imagem (texto alternativo)."); return; }
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (!detectImage(buf)) throw new Error("O arquivo não é uma imagem JPG, PNG ou WebP válida.");
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      await uploadFn({ data: { activityId, base64: btoa(bin), alt: alt.trim().slice(0, 300), caption: caption.trim().slice(0, 300), stepIndex: step === "" ? null : Number(step), sortOrder: nextOrder } });
      toast.success("Imagem adicionada"); setFile(null); setAlt(""); setCaption(""); setStep("");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
    refresh();
  }

  async function addVideo() {
    const v = parseVideoUrl(videoUrl);
    if (!v) { toast.error("Use um link válido do YouTube ou do Vimeo."); return; }
    setBusy(true);
    const { error } = await supabase.from("activity_media").insert({
      activity_id: activityId, media_type: "video", video_provider: v.provider, video_id: v.id,
      caption: videoTitle.trim().slice(0, 300), alt_text: videoTitle.trim().slice(0, 300), sort_order: nextOrder,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Vídeo adicionado"); setVideoUrl(""); setVideoTitle(""); refresh();
  }

  async function update(id: string, patch: { step_index?: number | null; alt_text?: string; caption?: string }) {
    const { error } = await supabase.from("activity_media").update(patch).eq("id", id);
    if (error) toast.error(error.message); else toast.success("Salvo");
    refresh();
  }

  async function setCover(id: string, value: boolean) {
    const { error } = await supabase.rpc("admin_set_media_cover", { p_media_id: id, p_is_cover: value });
    if (error) toast.error(error.message);
    refresh();
  }

  async function move(idx: number, dir: -1 | 1) {
    const ids = all.map((m) => m.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j]!, ids[idx]!];
    const { error } = await supabase.rpc("admin_reorder_media", { p_activity_id: activityId, p_ids: ids });
    if (error) toast.error(error.message);
    refresh();
  }

  async function remove(m: MediaItem) {
    if (!window.confirm("Remover esta mídia?")) return;
    const { error } = await supabase.from("activity_media").delete().eq("id", m.id);
    if (error) { toast.error(error.message); return; }
    if (m.storage_path) {
      const file = await supabase.storage.from(MEDIA_BUCKET).remove([m.storage_path]);
      // Sem permissão ou sem o arquivo, o armazenamento responde sem erro e com a lista vazia.
      if (file.error || !file.data.length)
        toast.warning("A imagem saiu da atividade, mas o arquivo pode ter ficado no armazenamento.", { description: `Arquivo: ${m.storage_path}`, duration: 15000 });
    }
    refresh();
  }

  const StepSelect = ({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) => (
    <select id={id} className="h-10 w-full rounded-md border bg-background px-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Imagem geral (galeria)</option>
      {steps.map((s, i) => <option key={i} value={i}>Passo {i + 1}: {s.slice(0, 50)}</option>)}
    </select>
  );

  const retry = retryFailed(media);
  if (retry) return <ErrorBox message="Não foi possível carregar as imagens e vídeos." onRetry={retry} />;

  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5">
      <div>
        <h2 className="text-xl font-bold">Imagens e vídeos (opcionais)</h2>
        <p className="text-sm text-muted-foreground">Imagens ficam privadas e só aparecem para quem pode ver a atividade. Vídeos só carregam quando o responsável clica em "Assistir demonstração".</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {all.map((m, idx) => (
          <MediaRow key={m.id} m={m} idx={idx} total={all.length} steps={steps} StepSelect={StepSelect}
            onMove={move} onCover={setCover} onUpdate={update} onRemove={remove} />
        ))}
      </ul>
      <div className="space-y-3 rounded-2xl border border-dashed p-4">
        <h3 className="font-bold">Nova imagem</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="mfile">Arquivo (JPG, PNG, WebP até 5 MB)</Label>
            <Input id="mfile" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
          <div className="space-y-1.5"><Label htmlFor="mstep">Vincular a</Label><StepSelect id="mstep" value={step} onChange={setStep} /></div>
          <div className="space-y-1.5"><Label htmlFor="malt">Descrição para acessibilidade</Label><Input id="malt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} /></div>
          <div className="space-y-1.5"><Label htmlFor="mcap">Legenda (opcional)</Label><Input id="mcap" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} /></div>
        </div>
        <Button className="rounded-full" onClick={upload} disabled={busy}>{busy ? "Enviando…" : "Adicionar imagem"}</Button>
      </div>
      <div className="space-y-3 rounded-2xl border border-dashed p-4">
        <h3 className="font-bold">Novo vídeo (YouTube ou Vimeo)</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="vurl">Link do vídeo</Label><Input id="vurl" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" maxLength={300} /></div>
          <div className="space-y-1.5"><Label htmlFor="vtitle">Título</Label><Input id="vtitle" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} maxLength={300} /></div>
        </div>
        <Button className="rounded-full" variant="outline" onClick={addVideo} disabled={busy}>Adicionar vídeo</Button>
      </div>
    </section>
  );
}

function MediaRow({ m, idx, total, StepSelect, steps, onMove, onCover, onUpdate, onRemove }: {
  m: MediaItem; idx: number; total: number; steps: string[];
  StepSelect: (p: { value: string; onChange: (v: string) => void }) => React.ReactElement;
  onMove: (i: number, d: -1 | 1) => void; onCover: (id: string, v: boolean) => void;
  onUpdate: (id: string, p: { step_index?: number | null; alt_text?: string; caption?: string }) => void; onRemove: (m: MediaItem) => void;
}) {
  const [alt, setAlt] = useState(m.alt_text);
  const [cap, setCap] = useState(m.caption);
  useEffect(() => { setAlt(m.alt_text); setCap(m.caption); }, [m.alt_text, m.caption]);
  const isImage = m.media_type === "image";
  return (
    <li className="space-y-2 rounded-2xl border p-3">
      {isImage ? (m.url ? <img src={m.url} alt={m.alt_text} className="h-auto max-h-56 w-full rounded-xl bg-muted/40 object-contain" />
        : <div className="flex aspect-video items-center justify-center rounded-xl bg-muted text-sm font-semibold">Prévia indisponível</div>)
        : <div className="flex aspect-video items-center justify-center rounded-xl bg-muted text-sm font-semibold">Vídeo {m.video_provider === "youtube" ? "YouTube" : "Vimeo"} · {m.video_id}</div>}
      {m.is_cover && <span className="inline-block rounded-full bg-sun px-2 py-0.5 text-xs font-bold">Capa</span>}
      {isImage && <Input aria-label="Descrição para acessibilidade" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} />}
      <Input aria-label={isImage ? "Legenda" : "Título"} placeholder={isImage ? "Legenda" : "Título"} value={cap} onChange={(e) => setCap(e.target.value)} maxLength={300} />
      {isImage && <StepSelect value={m.step_index === null || m.step_index >= steps.length ? "" : String(m.step_index)} onChange={(v) => onUpdate(m.id, { step_index: v === "" ? null : Number(v) })} />}
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="outline" disabled={(isImage && !alt.trim()) || (alt === m.alt_text && cap === m.caption)}
          onClick={() => onUpdate(m.id, isImage ? { alt_text: alt.trim(), caption: cap.trim() } : { caption: cap.trim(), alt_text: cap.trim() })}>Salvar textos</Button>
        {isImage && <Button size="sm" variant="ghost" onClick={() => onCover(m.id, !m.is_cover)}><Star className="h-4 w-4" /> {m.is_cover ? "Tirar capa" : "Usar como capa"}</Button>}
        <Button size="sm" variant="ghost" aria-label="Mover para cima" disabled={idx === 0} onClick={() => onMove(idx, -1)}><ArrowUp className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" aria-label="Mover para baixo" disabled={idx === total - 1} onClick={() => onMove(idx, 1)}><ArrowDown className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onRemove(m)}><Trash2 className="h-4 w-4" /> Remover</Button>
      </div>
    </li>
  );
}
