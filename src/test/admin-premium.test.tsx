import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const mocks = vi.hoisted(() => ({ grant: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/admin.functions", () => ({
  setTestPremium: mocks.grant,
  listGrantedPremiums: mocks.list,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
import { AdminPremium } from "@/components/admin-premium";
function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminPremium />
    </QueryClientProvider>,
  );
}
describe("painel Premium", () => {
  beforeEach(() => {
    mocks.grant.mockReset();
    mocks.list.mockResolvedValue([
      {
        userId: "t",
        email: "teste@example.com",
        currentPeriodEnd: null,
        grantedAt: "2026-12-09T21:00:00Z",
        status: "trialing",
      },
    ]);
  });
  it("prazo padrão é 90 dias e e-mail inválido não envia", async () => {
    setup();
    await screen.findByText("teste@example.com");
    expect(screen.getByLabelText("Prazo")).toHaveTextContent("90 dias");
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "invalido" } });
    expect(screen.getByRole("button", { name: "Conceder Premium" })).toBeDisabled();
    expect(mocks.grant).not.toHaveBeenCalled();
  });
  it("ilimitado pede confirmação e cancelar não grava", async () => {
    mocks.grant.mockResolvedValue({
      kind: "confirmation",
      email: "teste@example.com",
      currentPeriodEnd: "2027-03-09T21:00:00Z",
      version: "v",
    });
    setup();
    await screen.findByText("teste@example.com");
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "teste@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Conceder Premium" }));
    await screen.findByText(
      "Este usuário tem Premium sem data limite. Definir vencimento em 09/03/2027?",
    );
    expect(mocks.grant).toHaveBeenCalledWith({
      data: { email: "teste@example.com", grant: true, days: 90 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(mocks.grant).toHaveBeenCalledTimes(1);
  });
  it("confirmação envia a versão e mantém dias escolhidos", async () => {
    mocks.grant
      .mockResolvedValueOnce({
        kind: "confirmation",
        email: "teste@example.com",
        currentPeriodEnd: "2027-03-09T21:00:00Z",
        version: "v",
      })
      .mockResolvedValueOnce({
        kind: "saved",
        email: "teste@example.com",
        currentPeriodEnd: "2027-03-09T21:00:00Z",
      });
    setup();
    await screen.findByText("teste@example.com");
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "teste@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Conceder Premium" }));
    fireEvent.click(await screen.findByRole("button", { name: "Definir vencimento" }));
    await waitFor(() =>
      expect(mocks.grant).toHaveBeenLastCalledWith({
        data: { email: "teste@example.com", grant: true, days: 90, confirmedVersion: "v" },
      }),
    );
  });
  it("remoção só envia após confirmar", async () => {
    mocks.grant.mockResolvedValue({ kind: "removed", email: "teste@example.com" });
    setup();
    await screen.findByText("teste@example.com");
    fireEvent.click(screen.getByRole("button", { name: /^Remover$/ }));
    expect(mocks.grant).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: /^Remover Premium$/ }),
    );
    await waitFor(() =>
      expect(mocks.grant).toHaveBeenCalledWith({
        data: { email: "teste@example.com", grant: false, days: null },
      }),
    );
  });
});
