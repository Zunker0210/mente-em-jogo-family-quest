/** Marcador padronizado usado no conteúdo pedagógico. */
export const CHILD_MARKER = "{{nomeCrianca}}";
const MARKER_RE = /\{\{\s*nomeCrianca\s*\}\}/g;

/** Início de frase: começo do texto ou após . ! ? : … seguidos de espaço/aspas. */
function isSentenceStart(text: string, index: number): boolean {
  const before = text.slice(0, index).replace(/[\s"“'«(]+$/u, "");
  return before === "" || /[.!?:…]$/u.test(before);
}

/**
 * Substitui {{nomeCrianca}} pelo apelido da criança. Sem apelido, usa
 * "A criança" / "a criança" conforme a posição na frase. Retorna texto puro
 * (React escapa ao renderizar; nenhum HTML é interpretado).
 */
export function personalizeActivityText(text: string | null | undefined, childNickname?: string | null): string {
  if (!text) return "";
  const name = (childNickname ?? "").replace(/\s+/g, " ").trim();
  return text.replace(MARKER_RE, (_m, offset: number, full: string) => {
    if (name) return name;
    return isSentenceStart(full, offset) ? "A criança" : "a criança";
  });
}

const TEXT_FIELDS = [
  "title", "description", "objectives", "preparation", "text_example", "pedagogical_notes",
  "simplified_variant", "extra_challenge", "safety_notes",
] as const;
const LIST_FIELDS = ["instructions", "practical_tips", "materials"] as const;

/** Aplica a personalização a todos os campos pedagógicos de uma atividade (não altera o original). */
export function personalizeActivity<T extends Record<string, unknown>>(activity: T, childNickname?: string | null): T {
  const out: Record<string, unknown> = { ...activity };
  for (const k of TEXT_FIELDS) if (typeof out[k] === "string") out[k] = personalizeActivityText(out[k] as string, childNickname);
  for (const k of LIST_FIELDS)
    if (Array.isArray(out[k])) out[k] = (out[k] as unknown[]).map((s) => (typeof s === "string" ? personalizeActivityText(s, childNickname) : s));
  return out as T;
}
