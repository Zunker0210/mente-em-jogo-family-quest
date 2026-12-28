import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";

const db = vi.hoisted(() => ({ activity: vi.fn(), rpc: vi.fn() }));
const route = vi.hoisted(() => ({ id: "a1" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: db.rpc,
    from: (table: string) => ({
      select: () => table === "activities"
        ? { eq: () => ({ single: db.activity }) }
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
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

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
});
