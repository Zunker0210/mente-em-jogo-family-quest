// Importação de imagens em lote (capa + galeria por pasta de atividade).
// Lógica sem dependência de banco: quem chama injeta as operações reais.

export type Kind = "capa" | "galeria";
export type ImportInfo = { capa_alt?: string; capa_legenda?: string; galeria_alt?: string; galeria_legenda?: string };
export type Folder<F> = { slug: string; capa: F | null; galeria: F | null; info: F | null };
export type ItemStatus = "ausente" | "pronto" | "pulado" | "enviando" | "enviado" | "erro";
export type ItemState = { status: ItemStatus; message: string };

export const SESSION_MSG = "Sessão expirada — entre novamente e clique em Tentar novamente";
export const COVER_FAIL_MSG = "Erro: falha ao definir capa";
const IMAGE_RE = /^(capa|galeria)\.(jpe?g|png|webp)$/i;

/** Agrupa os arquivos pela pasta em que estão (o nome da pasta é o slug da atividade). */
export function groupBySlug<F>(files: { path: string; file: F }[]): Folder<F>[] {
  const map = new Map<string, Folder<F>>();
  for (const { path, file } of files) {
    const parts = path.split("/").filter(Boolean);
    const name = parts[parts.length - 1];
    const slug = parts[parts.length - 2];
    if (!name || !slug) continue;
    const img = IMAGE_RE.exec(name);
    const isInfo = name.toLowerCase() === "info.json";
    if (!img && !isInfo) continue;
    let f = map.get(slug);
    if (!f) { f = { slug, capa: null, galeria: null, info: null }; map.set(slug, f); }
    if (isInfo) f.info = file;
    else if (img?.[1]?.toLowerCase() === "capa") f.capa ??= file;
    else f.galeria ??= file;
  }
  return [...map.values()].sort((a, b) => a.slug.localeCompare(b.slug, "pt-BR", { numeric: true }));
}

export function parseInfo(text: string): ImportInfo | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const rec = raw as Record<string, unknown>;
    const out: ImportInfo = {};
    for (const k of ["capa_alt", "capa_legenda", "galeria_alt", "galeria_legenda"] as const) {
      const v = rec[k];
      if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 300);
    }
    return out;
  } catch { return null; }
}

export function textsFor(kind: Kind, title: string, info: ImportInfo): { alt: string; caption: string } {
  if (kind === "capa") return { alt: info.capa_alt ?? `Capa da atividade ${title}`.slice(0, 300), caption: info.capa_legenda ?? "" };
  return { alt: info.galeria_alt ?? `Passo a passo da atividade ${title}`.slice(0, 300), caption: info.galeria_legenda ?? "" };
}

/** Situação prevista antes do envio. */
export function planItem(kind: Kind, hasFile: boolean, activityFound: boolean, alreadyThere: boolean): ItemState {
  if (!hasFile) return { status: "ausente", message: "Sem arquivo" };
  if (!activityFound) return { status: "erro", message: "Atividade não encontrada" };
  if (alreadyThere) return { status: "pulado", message: kind === "capa" ? "Pulado (já tem capa)" : "Pulado (já tem galeria)" };
  return { status: "pronto", message: "Pronto para enviar" };
}

/** Marca a capa; se falhar, desfaz a imagem recém-criada para não sobrar como galeria. */
export async function setCoverOrRollback(ops: { setCover: () => Promise<void>; removeRow: () => Promise<void>; removeFile: () => Promise<void> }): Promise<{ ok: true } | { ok: false; cleaned: boolean }> {
  try { await ops.setCover(); return { ok: true }; }
  catch {
    try { await ops.removeRow(); } catch { return { ok: false, cleaned: false }; }
    try { await ops.removeFile(); } catch { /* o registro já saiu; o arquivo solto não aparece em lugar nenhum */ }
    return { ok: false, cleaned: true };
  }
}

export class SessionExpiredError extends Error {
  constructor() { super(SESSION_MSG); this.name = "SessionExpiredError"; }
}
export function isAuthError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return /acesso negado|unauthorized|forbidden|jwt|not authenticated|invalid token|\b401\b|\b403\b/i.test(msg);
}

export type Existing = { hasCover: boolean; hasGallery: boolean; nextOrder: number };
export type UploadOutcome = { ok: true } | { ok: false; cleaned: boolean };
export type ImportDeps<F> = {
  /** Leitura atual do banco: capa = imagem marcada como capa; galeria = imagem não marcada. */
  existing: (activityId: string) => Promise<Existing>;
  /** Para capa, só retorna depois de a imagem estar marcada como capa (ou desfeita). */
  upload: (a: { activityId: string; file: F; kind: Kind; alt: string; caption: string; sortOrder: number }) => Promise<UploadOutcome>;
  /** Ainda há sessão válida de administrador? */
  stillAllowed: () => Promise<boolean>;
};
export type ImportRow<F> = { activityId: string; title: string; capa: F | null; galeria: F | null; info: ImportInfo };

/**
 * Envia as imagens de uma atividade: capa primeiro e, só depois de concluída, reavalia e envia a galeria.
 * Lança SessionExpiredError quando a sessão cai — o lote inteiro deve parar.
 */
export async function importActivity<F>(row: ImportRow<F>, deps: ImportDeps<F>, onState: (kind: Kind, s: ItemState) => void, todo: { capa: boolean; galeria: boolean } = { capa: true, galeria: true }, shouldStop: () => boolean = () => false): Promise<void> {
  const stopIfLocked = async (kind: Kind, e?: unknown) => {
    if ((e !== undefined && isAuthError(e)) || !(await deps.stillAllowed().catch(() => false))) {
      onState(kind, { status: "erro", message: "Não enviada: sessão expirada" });
      throw new SessionExpiredError();
    }
  };
  let orphanCover = false;

  if (row.capa && todo.capa) {
    onState("capa", { status: "enviando", message: "Enviando…" });
    try {
      const ex = await deps.existing(row.activityId);
      if (ex.hasCover) onState("capa", { status: "pulado", message: "Pulado (já tem capa)" });
      else {
        const r = await deps.upload({ activityId: row.activityId, file: row.capa, kind: "capa", sortOrder: ex.nextOrder, ...textsFor("capa", row.title, row.info) });
        if (r.ok) onState("capa", { status: "enviado", message: "Enviada" });
        else {
          await stopIfLocked("capa");
          orphanCover = !r.cleaned;
          onState("capa", { status: "erro", message: r.cleaned ? COVER_FAIL_MSG : `${COVER_FAIL_MSG} — a imagem enviada não pôde ser removida; remova-a na ficha da atividade` });
        }
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) throw e;
      await stopIfLocked("capa", e);
      onState("capa", { status: "erro", message: `Erro: ${e instanceof Error ? e.message : "falha no envio"}` });
    }
  }

  if (row.galeria && todo.galeria) {
    if (shouldStop()) return;
    if (orphanCover) { onState("galeria", { status: "erro", message: "Não enviada: remova antes a capa que ficou pendente" }); return; }
    onState("galeria", { status: "enviando", message: "Enviando…" });
    try {
      const ex = await deps.existing(row.activityId); // releitura: a capa acima já está marcada
      if (ex.hasGallery) onState("galeria", { status: "pulado", message: "Pulado (já tem galeria)" });
      else {
        const r = await deps.upload({ activityId: row.activityId, file: row.galeria, kind: "galeria", sortOrder: ex.nextOrder, ...textsFor("galeria", row.title, row.info) });
        if (r.ok) onState("galeria", { status: "enviado", message: "Enviada" });
        else throw new Error("falha no envio");
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) throw e;
      await stopIfLocked("galeria", e);
      onState("galeria", { status: "erro", message: `Erro: ${e instanceof Error ? e.message : "falha no envio"}` });
    }
  }
}
