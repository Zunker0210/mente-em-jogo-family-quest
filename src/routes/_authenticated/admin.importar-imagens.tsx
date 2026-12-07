import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uploadActivityImage } from "@/lib/media.functions";
import { detectImage } from "@/lib/image-validate";
import {
  SESSION_MSG, SessionExpiredError, groupBySlug, importActivity, parseInfo, planItem,
  type ImportDeps, type ImportInfo, type ItemState, type Kind,
} from "@/lib/image-import";
import { ErrorBox, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/_authenticated/admin/importar-imagens")({
  head: () => ({ meta: [{ title: "Importar imagens — Mente em Jogo" }, { name: "description", content: "Envio em lote de capas e galerias das atividades." }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

const MAX_BYTES = 5 * 1024 * 1024;
type Row = {
  slug: string; activityId: string | null; title: string; info: ImportInfo; infoWarning: boolean;
  capa: File | null; galeria: File | null; capaUrl: string | null; galeriaUrl: string | null;
  capaState: ItemState; galeriaState: ItemState;
};
const BADGE: Record<ItemState["status"], string> = {
  ausente: "bg-muted text-muted-foreground", pronto: "bg-mint/20 text-foreground", pulado: "bg-sun/30 text-foreground",
  enviando: "bg-secondary text-secondary-foreground", enviado: "bg-mint text-foreground", erro: "bg-destructive/15 text-destructive",
};
const needsRun = (s: ItemState) => s.status === "pronto" || (s.status === "erro" && s.message !== "Atividade não encontrada");

function Page() {
  const qc = useQueryClient();
  const uploadFn = useServerFn(uploadActivityImage);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const urls = useRef<string[]>([]);
  const stop = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const base = useQuery({
    queryKey: ["import-media-base"],
    queryFn: async () => {
      const [acts, media] = await Promise.all([
        supabase.from("activities").select("id, slug, title").limit(2000),
        supabase.from("activity_media").select("activity_id, is_cover").eq("media_type", "image").limit(5000),
      ]);
      if (acts.error) throw acts.error;
      if (media.error) throw media.error;
      return { acts: acts.data, media: media.data };
    },
  });

  // Libera as miniaturas ao trocar de pasta e ao sair da tela.
  const releaseThumbs = () => { urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; };
  useEffect(() => releaseThumbs, []);

  async function onPick(list: FileList | null) {
    releaseThumbs();
    setBanner(null); setProgress({ done: 0, total: 0 });
    if (!list || !base.data) { setRows([]); return; }
    const folders = groupBySlug([...list].map((file) => ({ path: file.webkitRelativePath || file.name, file })));
    const bySlug = new Map(base.data.acts.map((a) => [a.slug, a]));
    const thumb = (f: File | null) => { if (!f) return null; const u = URL.createObjectURL(f); urls.current.push(u); return u; };
    const next: Row[] = [];
    for (const f of folders) {
      if (!f.capa && !f.galeria) continue;
      const act = bySlug.get(f.slug);
      const mine = act ? base.data.media.filter((m) => m.activity_id === act.id) : [];
      const parsed = f.info ? parseInfo(await f.info.text()) : null;
      next.push({
        slug: f.slug, activityId: act?.id ?? null, title: act?.title ?? "—", info: parsed ?? {}, infoWarning: !!f.info && !parsed,
        capa: f.capa, galeria: f.galeria, capaUrl: thumb(f.capa), galeriaUrl: thumb(f.galeria),
        capaState: planItem("capa", !!f.capa, !!act, mine.some((m) => m.is_cover)),
        galeriaState: planItem("galeria", !!f.galeria, !!act, mine.some((m) => !m.is_cover)),
      });
    }
    setRows(next);
  }

  const deps: ImportDeps<File> = {
    existing: async (activityId) => {
      const { data, error } = await supabase.from("activity_media").select("media_type, is_cover, sort_order").eq("activity_id", activityId);
      if (error) throw new Error(error.message);
      const imgs = data.filter((m) => m.media_type === "image");
      return { hasCover: imgs.some((m) => m.is_cover), hasGallery: imgs.some((m) => !m.is_cover), nextOrder: data.reduce((mx, m) => Math.max(mx, m.sort_order), 0) + 1 };
    },
    upload: async ({ activityId, file, kind, alt, caption, sortOrder }) => {
      if (file.size > MAX_BYTES) throw new Error("a imagem deve ter até 5 MB");
      const buf = new Uint8Array(await file.arrayBuffer());
      if (!detectImage(buf)) throw new Error("o arquivo não é uma imagem JPG, PNG ou WebP válida");
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const r = await uploadFn({ data: { activityId, base64: btoa(bin), alt, caption, stepIndex: null, sortOrder, asCover: kind === "capa" } });
      return r.ok ? { ok: true } : { ok: false, cleaned: r.cleaned };
    },
    stillAllowed: async () => {
      const { data: s } = await supabase.auth.getSession();
      const uid = s.session?.user.id;
      if (!uid) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
      return !error && data === true;
    },
  };

  async function run() {
    const snapshot = rows;
    const todo = snapshot.filter((r) => r.activityId && (needsRun(r.capaState) || needsRun(r.galeriaState)));
    const total = todo.reduce((n, r) => n + (needsRun(r.capaState) ? 1 : 0) + (needsRun(r.galeriaState) ? 1 : 0), 0);
    if (!total) return;
    stop.current = false; setBanner(null); setRunning(true); setProgress({ done: 0, total });
    let done = 0;
    const set = (slug: string, kind: Kind, s: ItemState) => {
      setRows((prev) => prev.map((r) => (r.slug === slug ? { ...r, [kind === "capa" ? "capaState" : "galeriaState"]: s } : r)));
      if (s.status !== "enviando") { done++; setProgress({ done: Math.min(done, total), total }); }
    };
    try {
      for (const r of todo) {
        if (stop.current) { setBanner("Importação interrompida. Clique em Tentar novamente para continuar de onde parou."); break; }
        await importActivity(
          { activityId: r.activityId!, title: r.title, capa: r.capa, galeria: r.galeria, info: r.info },
          deps, (k, s) => set(r.slug, k, s),
          { capa: needsRun(r.capaState), galeria: needsRun(r.galeriaState) }, () => stop.current,
        );
      }
    } catch (e) {
      setBanner(e instanceof SessionExpiredError ? SESSION_MSG : `A importação parou: ${e instanceof Error ? e.message : "erro inesperado"}`);
    }
    setRunning(false);
    qc.invalidateQueries({ queryKey: ["import-media-base"] });
    qc.invalidateQueries({ queryKey: ["activity-media"] });
  }

  if (base.isLoading) return <Loading />;
  if (base.error) return <ErrorBox message="Não foi possível carregar as atividades. Recarregue a página." />;

  const states = rows.flatMap((r) => [{ k: "capa" as const, s: r.capaState }, { k: "galeria" as const, s: r.galeriaState }]);
  const count = (f: (x: (typeof states)[number]) => boolean) => states.filter(f).length;
  const pending = count((x) => needsRun(x.s));
  const started = progress.total > 0;
  const counters = [
    ["Atividades encontradas", rows.filter((r) => r.activityId).length],
    ["Capas a enviar", count((x) => x.k === "capa" && x.s.status === "pronto")],
    ["Galerias a enviar", count((x) => x.k === "galeria" && x.s.status === "pronto")],
    ["Enviadas", count((x) => x.s.status === "enviado")],
    ["Puladas", count((x) => x.s.status === "pulado")],
    ["Erros", count((x) => x.s.status === "erro")],
  ] as const;

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-bold">Importar imagens em lote</h2>
        <p className="text-sm text-muted-foreground">
          Escolha uma pasta com uma subpasta por atividade, nomeada com o identificador da atividade (ex.: <code>semana-9-posicao-1</code>).
          Cada subpasta pode ter <code>capa</code> e <code>galeria</code> (JPG, PNG ou WebP, até 5 MB) e um <code>info.json</code> opcional com as descrições.
          Atividades que já têm capa ou galeria são puladas; nada é substituído.
        </p>
        <input ref={input} type="file" multiple className="sr-only" aria-label="Pasta de imagens" disabled={running}
          {...({ webkitdirectory: "" } as object)} onChange={(e) => { void onPick(e.target.files); e.target.value = ""; }} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-full" disabled={running} onClick={() => input.current?.click()}>{rows.length ? "Trocar pasta" : "Escolher pasta"}</Button>
          {rows.length > 0 && !running && <Button className="rounded-full" disabled={!pending} onClick={run}>{started ? "Tentar novamente" : "Iniciar importação"}</Button>}
          {running && <Button variant="destructive" className="rounded-full" onClick={() => { stop.current = true; }}>Parar</Button>}
        </div>
        {banner && <div role="alert" className="rounded-2xl bg-destructive/10 p-4 font-semibold text-destructive">{banner}</div>}
        {started && (
          <div className="space-y-1" role="status">
            <Progress value={(progress.done / progress.total) * 100} />
            <p className="text-sm text-muted-foreground">{progress.done} de {progress.total} imagens processadas{running ? "…" : ""}</p>
          </div>
        )}
      </section>

      {rows.length > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {counters.map(([label, n]) => (
              <div key={label} className="rounded-2xl border bg-card p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-2xl font-extrabold">{n}</dd></div>
            ))}
          </dl>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.slug} className="grid gap-3 rounded-2xl border bg-card p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <p className="truncate font-bold">{r.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.slug}</p>
                  {r.infoWarning && <p className="text-xs text-destructive">info.json inválido — usando descrições padrão</p>}
                </div>
                <Cell label="Capa" url={r.capaUrl} state={r.capaState} />
                <Cell label="Galeria" url={r.galeriaUrl} state={r.galeriaState} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Cell({ label, url, state }: { label: string; url: string | null; state: ItemState }) {
  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      {url ? <img src={url} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-muted/40 object-contain" /> : <div className="h-14 w-14 shrink-0 rounded-lg bg-muted/40" />}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <span className={`inline-block rounded-xl px-2 py-0.5 text-xs font-bold ${BADGE[state.status]}`}>{state.message}</span>
      </div>
    </div>
  );
}
