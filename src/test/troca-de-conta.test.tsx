import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";

const auth = vi.hoisted(() => ({ emit: (_event: string, _session: unknown) => {} }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { onAuthStateChange: (cb: typeof auth.emit) => { auth.emit = cb; return { data: { subscription: { unsubscribe: () => {} } } }; } } },
}));

import { Route as RootRoute } from "@/routes/__root";

const fetchName = vi.fn();
function Home() {
  const q = useQuery({ queryKey: ["children"], queryFn: fetchName });
  return <p>{q.data ? `Brincando com ${String(q.data)}` : "Carregando"}</p>;
}
const as = (id: string) => ({ user: { id } });
const emit = (event: string, session: unknown) => act(async () => { auth.emit(event, session); await new Promise((r) => setTimeout(r, 20)); });

// Componente raiz real do app, com uma página que mostra um dado da família.
function app(queryClient: QueryClient) {
  const root = createRootRoute({ component: RootRoute.options.component! });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: Home });
  return createRouter({ routeTree: root.addChildren([home]), context: { queryClient } as never, history: createMemoryHistory({ initialEntries: ["/"] }) });
}

async function open() {
  const queryClient = new QueryClient();
  render(<RouterProvider router={app(queryClient) as never} />);
  await screen.findByText("Brincando com Lia");
  // Dado de uma tela já visitada, guardado sem ninguém usando agora.
  queryClient.setQueryData(["sessions", "c1"], ["anotação da Lia"]);
  await emit("INITIAL_SESSION", as("a"));
  return queryClient;
}

describe("dados em memória na troca de conta", () => {
  beforeEach(() => { fetchName.mockReset().mockResolvedValue("Lia"); });

  it("ao encerrar a sessão, apaga tudo da memória", async () => {
    const qc = await open();
    await emit("SIGNED_OUT", null);
    expect(qc.getQueryData(["children"])).toBeUndefined();
    expect(qc.getQueryData(["sessions", "c1"])).toBeUndefined();
  });

  it("se entra outra pessoa, não mostra os dados da anterior nem enquanto carrega", async () => {
    const qc = await open();
    let release: (v: string) => void = () => {};
    fetchName.mockReturnValue(new Promise((r) => { release = r; }));
    await emit("SIGNED_IN", as("b"));
    expect(screen.queryByText("Brincando com Lia")).toBeNull();
    expect(qc.getQueryData(["sessions", "c1"])).toBeUndefined();
    await act(async () => { release("Bia"); await new Promise((r) => setTimeout(r, 20)); });
    expect(screen.getByText("Brincando com Bia")).toBeVisible();
  });

  it("se a mesma pessoa volta para a aba, mantém os dados na tela enquanto atualiza", async () => {
    const qc = await open();
    fetchName.mockReturnValue(new Promise(() => {}));
    await emit("SIGNED_IN", as("a"));
    expect(screen.getByText("Brincando com Lia")).toBeVisible();
    expect(qc.getQueryData(["sessions", "c1"])).toEqual(["anotação da Lia"]);
  });

  it("login vencido, sem ninguém ter entrado, não interrompe a leitura da página", async () => {
    let release: (v: string) => void = () => {};
    fetchName.mockReturnValue(new Promise((r) => { release = r; }));
    render(<RouterProvider router={app(new QueryClient()) as never} />);
    expect(await screen.findByText("Carregando")).toBeVisible();
    await emit("SIGNED_OUT", null);
    await act(async () => { release("Lia"); await new Promise((r) => setTimeout(r, 20)); });
    expect(screen.getByText("Brincando com Lia")).toBeVisible();
  });
});
