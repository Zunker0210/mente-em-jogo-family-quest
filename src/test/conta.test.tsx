import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType } from "react";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
const db = vi.hoisted(() => ({ getUser: vi.fn(), user_roles: vi.fn(), has_premium: vi.fn(), profiles: vi.fn(), subscriptions: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: db.getUser },
    rpc: () => db.has_premium(),
    from: (table: "user_roles" | "profiles" | "subscriptions" | "children") => ({
      select: () => ({ eq: () => (table === "user_roles" ? db.user_roles() : { maybeSingle: () => (table === "children" ? null : db[table]()) }) }),
    }),
  },
}));
vi.mock("@/lib/account.functions", () => ({ deleteMyAccount: vi.fn() }));
vi.mock("@/lib/children", () => ({ useSelectedChild: () => ({ list: [], child: null, select: vi.fn(), isLoading: false, query: { data: [] } }) }));
vi.mock("@/components/plans-grid", () => ({ PlansGrid: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => options,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  Outlet: () => <p>Conteúdo do admin</p>,
  useNavigate: () => vi.fn(),
}));

import { Route as Assinatura } from "@/routes/_authenticated/assinatura";
import { Route as Admin } from "@/routes/_authenticated/admin";
import { Route as Configuracoes } from "@/routes/_authenticated/configuracoes";
import { Route as Filhos } from "@/routes/_authenticated/filhos";

const failure = { data: null, error: { message: "Failed to fetch" } };
const flush = () => new Promise((r) => setTimeout(r, 20));

async function open(route: unknown) {
  const Page = (route as { component: ComponentType }).component;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><Page /></QueryClientProvider>);
  await act(flush);
  return qc;
}

describe("falha ao ler a conta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@teste.test" } }, error: null });
    db.user_roles.mockResolvedValue({ data: [{ role: "admin" }], error: null });
    db.has_premium.mockResolvedValue({ data: true, error: null });
    db.profiles.mockResolvedValue({ data: { display_name: "Ana" }, error: null });
    db.subscriptions.mockResolvedValue({ data: null, error: null });
  });

  it("assinante não aparece como Gratuito, e tentar novamente recupera", async () => {
    db.has_premium.mockResolvedValueOnce(failure);
    await open(Assinatura);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar sua assinatura.");
    expect(screen.queryByText("Gratuito")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Premium")).toBeVisible();
  });

  it("falha ao ler o usuário mostra erro em vez de carregar para sempre", async () => {
    db.getUser.mockResolvedValue({ data: { user: null }, error: { message: "Failed to fetch" } });
    await open(Assinatura);
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("administrador não vê Acesso restrito, e tentar novamente recupera", async () => {
    db.user_roles.mockResolvedValueOnce(failure);
    await open(Admin);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conferir seu acesso.");
    expect(screen.queryByText("Acesso restrito")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Conteúdo do admin")).toBeVisible();
  });

  it("quem não é administrador continua vendo Acesso restrito", async () => {
    db.user_roles.mockResolvedValue({ data: [{ role: "responsavel" }], error: null });
    await open(Admin);
    expect(await screen.findByText("Acesso restrito")).toBeVisible();
    expect(screen.queryByText("Conteúdo do admin")).toBeNull();
  });

  it("se só a atualização falhar, mantém os dados já carregados", async () => {
    const qc = await open(Assinatura);
    db.has_premium.mockResolvedValue(failure);
    await act(async () => { await qc.refetchQueries({ queryKey: ["account"] }); await flush(); });
    expect(await screen.findByText("Premium")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("configurações não deixa salvar o nome enquanto a conta carrega", async () => {
    db.user_roles.mockReturnValue(new Promise(() => {}));
    await open(Configuracoes);
    expect(await screen.findByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("configurações avisa que a conta não carregou, e tentar novamente recupera", async () => {
    db.subscriptions.mockResolvedValueOnce(failure);
    await open(Configuracoes);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar seus dados.");
    expect(screen.queryByLabelText("Nome")).toBeNull();
    expect(screen.getByRole("heading", { name: "Alterar senha" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("E-mail: a@teste.test")).toBeVisible();
    expect(screen.getByLabelText("Nome")).toHaveValue("Ana");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("cadastro de criança só abre com a conta carregada", async () => {
    db.user_roles.mockResolvedValue(failure);
    await open(Filhos);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar os perfis.");
    expect(screen.queryByRole("button", { name: /Novo perfil/ })).toBeNull();
  });
});
