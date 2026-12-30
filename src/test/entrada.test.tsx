import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, type AnyRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

const auth = vi.hoisted(() => ({ getUser: vi.fn(), getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: {} } }));
vi.mock("@/components/app-shell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/terms-gate", () => ({ TermsGate: ({ children }: { children: ReactNode }) => children }));

import { Route as RootRoute } from "@/routes/__root";
import { Route as AuthRoute } from "@/routes/auth";
import { Route as FamilyRoute } from "@/routes/_authenticated/route";

const session = { data: { session: { access_token: "t" } }, error: null };
const valid = { data: { user: { id: "u1" } }, error: null };
const fails = (error: Error) => ({ data: { user: null }, error });
const offline = fails(new AuthRetryableFetchError("Failed to fetch", 0));

// Rotas reais de entrada e login em uma árvore mínima, com a tela de erro real do app.
async function open(path: string) {
  const root = createRootRoute({ component: Outlet, errorComponent: RootRoute.options.errorComponent! });
  const parent = { getParentRoute: () => root };
  const family = FamilyRoute.update({ id: "/_authenticated", ...parent } as never) as unknown as AnyRoute;
  const login = AuthRoute.update({ id: "/auth", path: "/auth", ...parent } as never) as unknown as AnyRoute;
  const painel = createRoute({ getParentRoute: () => family, path: "/painel", component: () => <p>Painel da família</p> });
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree: root.addChildren([family.addChildren([painel]), login]), history });
  render(<RouterProvider router={router as never} />);
  // Tempo para um eventual vai e volta entre painel e login acontecer.
  await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
  return () => router.state.location.pathname;
}

describe("entrada do app", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    auth.getSession.mockResolvedValue(session);
  });

  it("com sessão válida abre o painel", async () => {
    auth.getUser.mockResolvedValue(valid);
    const path = await open("/painel");
    expect(screen.getByText("Painel da família")).toBeVisible();
    expect(path()).toBe("/painel");
  });

  it("sem sessão vai para o login", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.getUser.mockResolvedValue(fails(new AuthSessionMissingError()));
    const path = await open("/painel");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible();
    expect(path()).toBe("/auth");
  });

  it.each([
    ["sem rede", new AuthRetryableFetchError("Failed to fetch", 0)],
    ["servidor fora do ar", new AuthRetryableFetchError("Bad gateway", 502)],
    ["excesso de tentativas", new AuthApiError("Too many requests", 429, "over_request_rate_limit")],
  ])("%s: mostra a tela de erro sem sair do painel, e tentar novamente recupera", async (_caso, error) => {
    auth.getUser.mockResolvedValue(fails(error));
    const path = await open("/painel");
    expect(screen.getByText("Esta página não carregou")).toBeVisible();
    expect(path()).toBe("/painel");
    auth.getUser.mockResolvedValue(valid);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Painel da família")).toBeVisible();
  });

  it("tentar novamente ainda sem rede mantém a tela de erro", async () => {
    auth.getUser.mockResolvedValue(offline);
    const path = await open("/painel");
    const calls = auth.getUser.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(auth.getUser.mock.calls.length).toBeGreaterThan(calls));
    expect(await screen.findByText("Esta página não carregou")).toBeVisible();
    expect(path()).toBe("/painel");
  });

  it("conta excluída com sessão guardada fica no login, sem looping", async () => {
    auth.getUser.mockResolvedValue(fails(new AuthApiError("User from sub claim in JWT does not exist", 403, "user_not_found")));
    const path = await open("/painel");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible();
    expect(path()).toBe("/auth");
    expect(auth.getUser.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("login com sessão válida segue para o painel", async () => {
    auth.getUser.mockResolvedValue(valid);
    const path = await open("/auth");
    expect(await screen.findByText("Painel da família")).toBeVisible();
    expect(path()).toBe("/painel");
  });

  it("login sem rede, com sessão guardada, oferece tentar novamente", async () => {
    auth.getUser.mockResolvedValue(offline);
    await open("/auth");
    expect(screen.getByText("Esta página não carregou")).toBeVisible();
    auth.getUser.mockResolvedValue(valid);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Painel da família")).toBeVisible();
  });
});
