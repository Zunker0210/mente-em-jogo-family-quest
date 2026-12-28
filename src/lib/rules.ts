// Regras de negócio espelhadas do banco (a validação real fica nas políticas RLS e triggers).

export const FREE_LEVEL_NUMBER = 1;

export function canAccessLevel(levelNumber: number, opts: { isPremium: boolean; isAdmin?: boolean }) {
  if (opts.isAdmin) return true;
  if (levelNumber === FREE_LEVEL_NUMBER) return true;
  return opts.isPremium;
}

export function maxChildren(isPremium: boolean) {
  return isPremium ? 3 : 1;
}

export type LevelState = "disponivel" | "andamento" | "concluido" | "premium" | "preparacao";

export function levelState(input: {
  levelNumber: number;
  publishedCount: number;
  accessible: boolean;
  doneDistinct: number;
}): LevelState {
  if (input.publishedCount === 0) return "preparacao";
  if (!input.accessible) return "premium";
  if (input.doneDistinct >= input.publishedCount) return "concluido";
  if (input.doneDistinct > 0) return "andamento";
  return "disponivel";
}

export const LEVEL_STATE_LABEL: Record<LevelState, string> = {
  disponivel: "Disponível",
  andamento: "Em andamento",
  concluido: "Concluído",
  premium: "Premium",
  preparacao: "Conteúdo em preparação",
};

export const COMPLETION_LABEL = {
  autonomia: "Realizou com autonomia",
  com_ajuda: "Realizou com ajuda",
  explorando: "Ainda está explorando",
  sem_interesse: "Não demonstrou interesse",
} as const;

export const INTEREST_LABEL = {
  muito: "Muito interesse",
  algum: "Algum interesse",
  pouco: "Pouco interesse",
} as const;

export function canPublishActivity(a: {
  description: string;
  objectives: string;
  materials: string[];
  instructions: string[];
}) {
  return (
    a.description.trim().length >= 10 &&
    a.objectives.trim().length >= 5 &&
    a.materials.filter((m) => m.trim()).length > 0 &&
    a.instructions.filter((s) => s.trim()).length > 0
  );
}

export type ChecklistMedia = { is_cover: boolean; media_type: string };

/** Completeness indicators shown to admins. Informative only: publishing is never blocked by them. */
export function activityChecklist(media: ChecklistMedia[], skillCount: number) {
  return {
    hasCover: media.some((m) => m.media_type === "image" && m.is_cover),
    gallery: media.filter((m) => m.media_type === "image" && !m.is_cover).length,
    hasVideo: media.some((m) => m.media_type === "video"),
    skills: skillCount,
  };
}

/** Published without a cover or without a video. */
export function isPublishedIncomplete(status: string, media: ChecklistMedia[]) {
  const c = activityChecklist(media, 0);
  return status === "published" && (!c.hasCover || !c.hasVideo);
}

/** Confirmation text when an activity is about to be published without cover and/or video; null when nothing is missing. */
export function publishWarning(media: ChecklistMedia[]) {
  const c = activityChecklist(media, 0);
  const missing = [...(c.hasCover ? [] : ["capa"]), ...(c.hasVideo ? [] : ["vídeo"])];
  return missing.length ? `Esta atividade será publicada sem ${missing.join(" e sem ")}. Continuar?` : null;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Campos obrigatórios que faltam em um documento legal. Sem versão, ninguém consegue aceitar os Termos nem entrar no app. */
export function legalDocMissing(d: { title?: string; body?: string; version?: string }) {
  return [
    ...(d.title?.trim() ? [] : ["título"]),
    ...(d.body?.trim() ? [] : ["texto"]),
    ...(d.version?.trim() ? [] : ["versão"]),
  ];
}
