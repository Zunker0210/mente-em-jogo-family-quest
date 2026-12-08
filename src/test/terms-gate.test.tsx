import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a), auth: { signOut: vi.fn() } },
}));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));

import { TermsGate } from "@/components/terms-gate";

function setup(answers: Record<string, { data?: unknown; error?: unknown }>) {
  rpc.mockImplementation(async (name: string) => answers[name] ?? { data: null, error: null });
  const qc = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  render(<QueryClientProvider client={qc}><TermsGate><p>CONTEUDO PROTEGIDO</p></TermsGate></QueryClientProvider>);
}

describe("TermsGate", () => {
  beforeEach(() => rpc.mockReset());

  it("falha técnica na verificação nunca libera o acesso", async () => {
    setup({ has_accepted_current_terms: { error: { message: "rede" } }, current_terms_version: { data: "2026-10-30" } });
    await screen.findByText("Tentar novamente", {}, { timeout: 4000 });
    expect(screen.queryByText("CONTEUDO PROTEGIDO")).toBeNull();
  });

  it("quem não aceitou a versão vigente vê o aceite e não o conteúdo", async () => {
    setup({ has_accepted_current_terms: { data: false }, current_terms_version: { data: "2026-10-30" } });
    await screen.findByText(/versão 2026-10-30/);
    expect(screen.queryByText("CONTEUDO PROTEGIDO")).toBeNull();
  });

  it("nova versão dos Termos exige nova confirmação, sem aceite automático", async () => {
    setup({ has_accepted_current_terms: { data: false }, current_terms_version: { data: "2027-01-01" } });
    await screen.findByText(/versão 2027-01-01/);
    expect(rpc.mock.calls.some((c) => c[0] === "accept_current_terms")).toBe(false);
    expect(screen.getByRole("button", { name: "Aceitar e continuar" })).toBeDisabled();
  });

  it("quem aceitou a versão vigente acessa o conteúdo", async () => {
    setup({ has_accepted_current_terms: { data: true }, current_terms_version: { data: "2026-10-30" } });
    await waitFor(() => expect(screen.getByText("CONTEUDO PROTEGIDO")).toBeTruthy());
  });

  it("nova versão da Política de Privacidade reabre o aceite e o registro leva as duas versões", async () => {
    setup({
      has_accepted_current_terms: { data: false },
      current_terms_version: { data: "2026-10-30" },
      current_privacy_version: { data: "2027-02-01" },
      accept_current_terms: { data: {} },
    });
    await screen.findByText(/Política de Privacidade \(versão 2027-02-01\)/);
    expect(screen.queryByText("CONTEUDO PROTEGIDO")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Aceitar e continuar" }));
    await waitFor(() => expect(screen.getByText("CONTEUDO PROTEGIDO")).toBeTruthy());
    expect(rpc).toHaveBeenCalledWith("accept_current_terms", { p_version: "2026-10-30", p_privacy_version: "2027-02-01" });
  });

  it("falha ao ler a versão da Privacidade nunca libera o acesso", async () => {
    setup({ has_accepted_current_terms: { data: true }, current_terms_version: { data: "2026-10-30" }, current_privacy_version: { error: { message: "rede" } } });
    await screen.findByText("Tentar novamente", {}, { timeout: 4000 });
    expect(screen.queryByText("CONTEUDO PROTEGIDO")).toBeNull();
  });
});
