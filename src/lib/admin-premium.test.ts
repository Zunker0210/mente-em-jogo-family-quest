import { describe, expect, it } from "vitest";
import {
  comparePremiumEnds,
  DAY_MS,
  familyPremiumNotice,
  premiumDate,
  premiumInput,
  premiumSituation,
  renewedEnd,
} from "./admin-premium";

const now = Date.parse("2026-12-09T21:00:00Z");
describe("Premium concedido pelo admin", () => {
  it("renovação futura soma ao vencimento, não à data de hoje", () => {
    expect(renewedEnd("2027-02-08T21:00:00Z", 30, now)).toBe("2027-03-10T21:00:00.000Z");
  });
  it("renovação vencida soma a partir de agora", () => {
    expect(renewedEnd("2026-11-30T21:00:00Z", 90, now)).toBe("2027-03-09T21:00:00.000Z");
  });
  it("prazo vira sem data limite quando days é null", () => {
    expect(renewedEnd("2027-02-08T21:00:00Z", null, now)).toBeNull();
  });
  it("sem data limite vira prazo contado de agora", () => {
    expect(renewedEnd(null, 30, now)).toBe("2027-01-08T21:00:00.000Z");
    expect(renewedEnd(null, null, now)).toBeNull();
  });
  it("padrão é 90 e aceita somente dias inteiros de 1 a 365 ou null", () => {
    expect(premiumInput.parse({ email: " teste@example.com ", grant: true }).days).toBe(90);
    for (const days of [0, 366, 1.5])
      expect(
        premiumInput.safeParse({ email: "teste@example.com", grant: true, days }).success,
      ).toBe(false);
    expect(premiumInput.safeParse({ email: "inválido", grant: true, days: 90 }).success).toBe(
      false,
    );
    expect(
      premiumInput.parse({ email: "teste@example.com", grant: true, days: null }).days,
    ).toBeNull();
  });
  it("avisa nos 7 dias, arredonda para cima e vence no instante exato", () => {
    expect(premiumSituation(new Date(now + 7 * DAY_MS).toISOString(), now).label).toBe(
      "Vence em 7 dias",
    );
    expect(premiumSituation(new Date(now + 7 * DAY_MS + 1).toISOString(), now).label).toBe("Ativo");
    expect(premiumSituation(new Date(now + 1).toISOString(), now).label).toBe("Vence em 1 dias");
    expect(premiumSituation(new Date(now).toISOString(), now).label).toBe("Vencido");
    expect(premiumSituation(null, now).label).toBe("Ativo");
  });
  it("ordena vencidos primeiro, próximos depois, ilimitados ao fim", () => {
    const values = [
      null,
      "2027-02-08T21:00:00Z",
      "2026-11-30T21:00:00Z",
      "2026-12-12T21:00:00Z",
    ].map((currentPeriodEnd) => ({ currentPeriodEnd }));
    expect(values.sort(comparePremiumEnds).map((v) => v.currentPeriodEnd)).toEqual([
      "2026-11-30T21:00:00Z",
      "2026-12-12T21:00:00Z",
      "2027-02-08T21:00:00Z",
      null,
    ]);
  });
  it("datas usam São Paulo, não a data UTC", () => {
    expect(premiumDate("2026-12-10T01:00:00Z")).toBe("09/12/2026");
  });
  it("família vê os avisos apenas nos cenários previstos", () => {
    expect(familyPremiumNotice("2026-11-30T21:00:00Z", now)).toBe(
      "Seu acesso Premium terminou em 30/11/2026. Os níveis 2 a 10 ficam bloqueados até a renovação.",
    );
    expect(familyPremiumNotice("2026-12-12T21:00:00Z", now)).toBe(
      "Seu acesso Premium termina em 12/12/2026.",
    );
    expect(familyPremiumNotice(null, now)).toBe(
      "Premium concedido pela equipe, sem data de término.",
    );
    expect(familyPremiumNotice("2027-02-08T21:00:00Z", now)).toBeNull();
  });
});
