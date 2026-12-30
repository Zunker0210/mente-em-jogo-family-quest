import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
const account = vi.hoisted(() => ({ useAccount: vi.fn() }));
vi.mock("@/lib/account", () => ({ useAccount: account.useAccount }));
vi.mock("@/components/plans-grid", () => ({ PlansGrid: () => null }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: ComponentType }) => options,
}));
import { Route } from "@/routes/_authenticated/assinatura";
const Page = (Route as unknown as { component: ComponentType }).component;
function setup(end: string | null, provider = "admin", status = "trialing") {
  account.useAccount.mockReturnValue({
    isLoading: false,
    data: {
      isPremium: end === null || Date.parse(end) > Date.now(),
      subscription: {
        provider,
        current_period_end: end,
        granted_by_admin: "admin",
        status,
      },
    },
  });
  render(<Page />);
}
describe("avisos da assinatura da família", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T21:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());
  it("concedida vencida avisa bloqueio e mostra Gratuito", () => {
    setup("2026-11-30T21:00:00Z");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Seu acesso Premium terminou em 30/11/2026. Os níveis 2 a 10 ficam bloqueados até a renovação.",
    );
    expect(screen.getByText("Gratuito")).toBeVisible();
  });
  it("concedida próxima do vencimento avisa sem trocar o plano", () => {
    setup("2026-12-12T21:00:00Z");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Seu acesso Premium termina em 12/12/2026.",
    );
    expect(screen.getByText("Premium")).toBeVisible();
  });
  it("concedida ilimitada mostra aviso", () => {
    setup(null);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Premium concedido pela equipe, sem data de término.",
    );
  });
  it("não exibe aviso de concessão para outros provedores", () => {
    setup(null, "outro");
    expect(screen.queryByRole("status")).toBeNull();
  });
  it.each([
    ["trialing", null, "Situação: Ativa · concedido pela equipe"],
    ["active", "2027-03-01T12:00:00Z", "Situação: Ativa · válido até 01/03/2027 · concedido pela equipe"],
    ["trialing", "2026-11-30T21:00:00Z", "Situação: Vencida · venceu em 30/11/2026 · concedido pela equipe"],
    ["expired", "2026-11-30T21:00:00Z", "Situação: Vencida · venceu em 30/11/2026 · concedido pela equipe"],
    ["past_due", "2027-03-01T12:00:00Z", "Situação: Pagamento pendente · válido até 01/03/2027 · concedido pela equipe"],
    ["canceled", null, "Situação: Cancelada · concedido pela equipe"],
  ])("situação %s com término %s aparece em português", (status, end, text) => {
    setup(end, "admin", status);
    expect(screen.getByText(/^Situação:/)).toHaveTextContent(text);
  });
});
