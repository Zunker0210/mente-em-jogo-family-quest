import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";

const db = vi.hoisted(() => ({ activity: vi.fn(), media: vi.fn(), rpc: vi.fn() }));
const route = vi.hoisted(() => ({ id: "a1" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: db.rpc,
    from: (table: string) => ({
      select: () => table === "activities"
        ? { eq: () => ({ single: db.activity }) }
        : table === "activity_media" ? { eq: db.media }
        : { order: async () => ({ data: [], error: null }) },
    }),
  },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ ...options, useParams: () => ({ id: route.id }) }),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("@/components/admin-media", () => ({ AdminMedia: () => null }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { Route } from "@/routes/_authenticated/admin.atividades.$id";
const Page = (Route as unknown as { component: ComponentType }).component;

const activity = {
  id: "a1", week_id: "w1", position: 1, title: "Caça às cores", slug: "caca-as-cores", description: "", objectives: "",
  recommended_development_stage: "", duration_minutes: 10, materials: [], preparation: "", instructions: [], text_example: "",
  pedagogical_notes: "", practical_tips: [], simplified_variant: "", extra_challenge: "", safety_notes: "",
  status: "draft", activity_skills: [], updated_at: "2026-12-01T10:00:00.123456+00:00",
};
const failure = { data: null, error: { message: "rede" } };

// O React Query avisa os componentes em um ciclo seguinte.
const flush = () => new Promise((r) => setTimeout(r, 20));

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><Page /></QueryClientProvider>);
  return qc;
}

describe("edição de atividade", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    route.id = "a1";
    db.activity.mockResolvedValue({ data: activity, error: null });
    db.rpc.mockResolvedValue({ data: "a1", error: null });
  });

  it("falha ao carregar mostra erro em vez do formulário em branco e permite tentar de novo", async () => {
    db.activity.mockResolvedValueOnce(failure);
    setup();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByLabelText("Nome")).toHaveValue("Caça às cores"));
  });

  it("falha ao atualizar em segundo plano mantém a proteção contra edição simultânea", async () => {
    const qc = setup();
    await waitFor(() => expect(screen.getByLabelText("Nome")).toHaveValue("Caça às cores"));
    db.activity.mockResolvedValueOnce(failure);
    await act(async () => { await qc.refetchQueries({ queryKey: ["admin-activity"] }); await flush(); });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("admin_save_activity", expect.objectContaining({
      p_id: "a1", p_expected_updated_at: activity.updated_at,
    })));
  });

  it("atividade nova abre o formulário sem consultar atividade existente", async () => {
    route.id = "nova";
    setup();
    expect(await screen.findByLabelText("Nome")).toHaveValue("");
    expect(db.activity).not.toHaveBeenCalled();
  });

  const name = () => screen.getByLabelText("Nome");
  const type = (value: string) => fireEvent.change(name(), { target: { value } });
  const save = () => fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  const changed = (patch: object) => ({ data: { ...activity, updated_at: "2026-12-02T10:00:00+00:00", ...patch }, error: null });
  const open = async () => {
    const qc = setup();
    await waitFor(() => expect(name()).toHaveValue("Caça às cores"));
    return qc;
  };

  it("campos ficam travados até a tela recarregar depois de salvar", async () => {
    await open();
    type("Título novo");
    let release: (v: unknown) => void = () => {};
    db.activity.mockReturnValueOnce(new Promise((r) => { release = r; }));
    save();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(name()).toBeDisabled();
    await act(async () => { release(changed({ title: "Título novo" })); await flush(); });
    expect(name()).toBeEnabled();
    expect(name()).toHaveValue("Título novo");
  });

  it("segundo salvamento usa a versão recarregada", async () => {
    await open();
    type("Título novo");
    db.activity.mockResolvedValue(changed({ title: "Título novo" }));
    save();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await waitFor(() => expect(name()).toBeEnabled());
    type("Título final");
    save();
    await waitFor(() => expect(db.rpc).toHaveBeenLastCalledWith("admin_save_activity", expect.objectContaining({
      p_data: expect.objectContaining({ title: "Título final" }), p_expected_updated_at: "2026-12-02T10:00:00+00:00",
    })));
  });

  it("alteração feita em outra aba não apaga o rascunho nem burla o aviso de conflito", async () => {
    const qc = await open();
    type("Meu rascunho");
    db.activity.mockResolvedValue(changed({ title: "De outra aba" }));
    await act(async () => { await qc.refetchQueries({ queryKey: ["admin-activity"] }); await flush(); });
    expect(name()).toHaveValue("Meu rascunho");
    const conflict = "Esta atividade foi alterada por outra pessoa. Recarregue a página antes de salvar.";
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "PT409", message: conflict } });
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(conflict));
    expect(db.rpc).toHaveBeenCalledWith("admin_save_activity", expect.objectContaining({ p_expected_updated_at: activity.updated_at }));
    expect(name()).toHaveValue("Meu rascunho");
    expect(name()).toBeEnabled();
  });

  it("sem rascunho, a tela acompanha a alteração feita em outra aba", async () => {
    const qc = await open();
    db.activity.mockResolvedValue(changed({ title: "De outra aba" }));
    await act(async () => { await qc.refetchQueries({ queryKey: ["admin-activity"] }); await flush(); });
    expect(name()).toHaveValue("De outra aba");
  });

  it("se a recarga falhar depois de salvar, avisa para recarregar a página", async () => {
    await open();
    type("Título novo");
    db.activity.mockResolvedValueOnce(failure);
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("A atividade foi salva, mas a tela não atualizou. Recarregue a página antes de continuar."));
    expect(name()).toHaveValue("Título novo");
  });

  it("campos ficam travados durante a conferência de capa e vídeo", async () => {
    db.activity.mockResolvedValue({ data: { ...activity, description: "Descrição completa", objectives: "Objetivo", materials: ["copo"], instructions: ["Passo"] }, error: null });
    await open();
    Element.prototype.scrollIntoView = () => {}; // o jsdom não tem; o Select do Radix usa
    // jsdom não abre o Select do Radix com clique; o teclado abre e escolhe.
    const status = screen.getAllByRole("combobox").at(-1)!;
    fireEvent.keyDown(status, { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("option", { name: /Publicad/ }), { key: "Enter" });
    let release: (v: unknown) => void = () => {};
    db.media.mockReturnValueOnce(new Promise((r) => { release = r; }));
    save();
    await waitFor(() => expect(db.media).toHaveBeenCalled());
    expect(name()).toBeDisabled();
    await act(async () => { release({ data: [], error: null }); await flush(); });
    expect(await screen.findByText("Publicar atividade incompleta?")).toBeVisible();
    expect(name()).toBeEnabled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
});
