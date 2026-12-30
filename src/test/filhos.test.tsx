import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType } from "react";

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const db = vi.hoisted(() => ({ insert: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ delete: () => ({ eq: db.remove }), insert: () => ({ select: () => ({ single: db.insert }) }) }) },
}));
vi.mock("@/lib/account", () => ({ useAccount: () => ({ data: { isPremium: true, user: { id: "u1" } }, isLoading: false }) }));
vi.mock("@/lib/children", () => {
  const child = { id: "c1", nickname: "Lia", avatar_key: "raposa", interests: [], current_level_number: 1, start_date: "2026-01-01" };
  return { useSelectedChild: () => ({ list: [child], child, select: vi.fn(), isLoading: false, query: { data: [child] } }) };
});
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: object) => options }));

import { Route } from "@/routes/_authenticated/filhos";

const Page = (Route as unknown as { component: ComponentType }).component;

describe("Meus filhos: erros visíveis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    render(<QueryClientProvider client={new QueryClient()}><Page /></QueryClientProvider>);
  });

  async function create() {
    fireEvent.click(screen.getByRole("button", { name: /Novo perfil/ }));
    fireEvent.change(await screen.findByLabelText("Apelido *"), { target: { value: "Bia" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  }

  it("avisa quando a exclusão do perfil falha", async () => {
    db.remove.mockResolvedValue({ error: { code: "", message: "TypeError: Failed to fetch" } });
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await screen.findByText("Excluir o perfil de Lia?");
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Não foi possível excluir o perfil. Tente novamente."));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("mostra o motivo quando o limite de perfis do plano é atingido", async () => {
    const message = "Limite de perfis infantis do seu plano atingido.";
    db.insert.mockResolvedValue({ data: null, error: { code: "P0001", message } });
    await create();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
  });

  it("não mostra texto técnico do banco para a família", async () => {
    db.insert.mockResolvedValue({ data: null, error: { code: "42501", message: "new row violates row-level security policy" } });
    await create();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Erro ao salvar"));
  });
});
