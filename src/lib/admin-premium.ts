import { z } from "zod";

export const DAY_MS = 86_400_000;
export const premiumInput = z.object({
  email: z.string().trim().email().max(255),
  grant: z.boolean(),
  days: z.number().int().min(1).max(365).nullable().default(90),
  confirmedVersion: z.string().optional(),
});

export function renewedEnd(currentEnd: string | null, days: number | null, now: number) {
  if (days === null) return null;
  return new Date(
    Math.max(now, currentEnd === null ? now : Date.parse(currentEnd)) + days * DAY_MS,
  ).toISOString();
}

export function premiumSituation(end: string | null, now = Date.now()) {
  if (end === null) return { kind: "indefinite", label: "Ativo", days: null } as const;
  const days = Math.ceil((Date.parse(end) - now) / DAY_MS);
  if (days <= 0) return { kind: "expired", label: "Vencido", days } as const;
  if (days <= 7) return { kind: "expiring", label: `Vence em ${days} ${days === 1 ? "dia" : "dias"}`, days } as const;
  return { kind: "active", label: "Ativo", days } as const;
}

export function premiumDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(
    new Date(value),
  );
}

export function comparePremiumEnds(
  a: { currentPeriodEnd: string | null },
  b: { currentPeriodEnd: string | null },
) {
  return (
    (a.currentPeriodEnd === null ? Infinity : Date.parse(a.currentPeriodEnd)) -
    (b.currentPeriodEnd === null ? Infinity : Date.parse(b.currentPeriodEnd))
  );
}

/** Situação da assinatura para a família: "ativa" no banco com o prazo vencido já não vale. */
export function subscriptionSituation(status: string, end: string | null, now = Date.now()) {
  if (status === "past_due") return "Pagamento pendente";
  if (status === "canceled") return "Cancelada";
  return status === "expired" || premiumSituation(end, now).kind === "expired" ? "Vencida" : "Ativa";
}

export function familyPremiumNotice(end: string | null, now = Date.now()) {
  const state = premiumSituation(end, now);
  if (end === null) return "Premium concedido pela equipe, sem data de término.";
  if (state.kind === "expired")
    return `Seu acesso Premium terminou em ${premiumDate(end)}. Os níveis 2 a 10 ficam bloqueados até a renovação.`;
  if (state.kind === "expiring") return `Seu acesso Premium termina em ${premiumDate(end)}.`;
  return null;
}
