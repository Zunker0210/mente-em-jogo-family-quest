import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType } from "react";

const db = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ in: db.read }), upsert: db.upsert }) },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: ComponentType }) => options,
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { Route } from "@/routes/_authenticated/admin.conteudo";
const Page = (Route as unknown as { component: ComponentType }).component;

const rows = (termsBody = "Texto dos termos") => [
  { key: "terms", value_json: { title: "Termos", body: termsBody, version: "2026-10-30", format: "markdown" } },
  { key: "privacy", value_json: { title: "Privacidade", body: "Texto da política", version: "2026-10-30", format: "markdown" } },
];
const failure = { data: null, error: { message: "rede" } };

// O React Query avisa os componentes em um ciclo seguinte.
const flush = () => new Promise((r) => setTimeout(r, 20));

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><Page /></QueryClientProvider>);
  return qc;
}
const termsSave = () => screen.getAllByRole("button", { name: "Salvar" })[0]!;
const termsBody = () => screen.getAllByLabelText("Texto em Markdown")[0]!;

describe("editor de Termos e Política", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.read.mockResolvedValue({ data: rows(), error: null });
    db.upsert.mockResolvedValue({ error: null });
  });

  it("não salva os Termos sem versão e diz o que falta", async () => {
    setup();
    fireEvent.change((await screen.findAllByLabelText("Versão vigente"))[0]!, { target: { value: "  " } });
    fireEvent.click(termsSave());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Para salvar, preencha: versão."));
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("salva o documento completo", async () => {
    setup();
    fireEvent.change((await screen.findAllByLabelText("Versão vigente"))[0]!, { target: { value: "2027-01-01" } });
    fireEvent.click(termsSave());
    await waitFor(() => expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({
      key: "terms", value_json: { title: "Termos", body: "Texto dos termos", version: "2027-01-01", format: "markdown" },
    })));
  });

  it("falha ao carregar mostra erro em vez do editor em branco e permite tentar de novo", async () => {
    db.read.mockResolvedValueOnce(failure);
    setup();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(termsBody()).toHaveValue("Texto dos termos"));
  });

  it("falha ao atualizar em segundo plano mantém o texto em edição", async () => {
    const qc = setup();
    await screen.findAllByLabelText("Texto em Markdown");
    fireEvent.change(termsBody(), { target: { value: "Rascunho" } });
    db.read.mockResolvedValueOnce(failure);
    await act(async () => { await qc.refetchQueries(); await flush(); });
    expect(termsBody()).toHaveValue("Rascunho");
  });

  it("edição feita depois de salvar não se perde quando a tela atualiza", async () => {
    const qc = setup();
    await screen.findAllByLabelText("Texto em Markdown");
    fireEvent.change(termsBody(), { target: { value: "Versão salva" } });
    db.read.mockResolvedValue({ data: rows("Versão salva"), error: null });
    fireEvent.click(termsSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await waitFor(() => expect(termsSave()).toBeEnabled());
    fireEvent.change(termsBody(), { target: { value: "Edição seguinte" } });
    await act(async () => { await qc.refetchQueries(); await flush(); });
    expect(termsBody()).toHaveValue("Edição seguinte");
  });
});
