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

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
