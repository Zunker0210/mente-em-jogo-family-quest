import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";

// Banco simulado: cada tabela responde com seus dados, ou com erro se estiver em `failing`.
const db = vi.hoisted(() => ({ rows: {} as Record<string, unknown>, failing: new Set<string>() }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = (name: string) => {
    let single = false;
    const q: unknown = new Proxy({}, {
      get: (_t, prop) => prop === "then"
        ? (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) =>
            Promise.resolve(db.failing.has(name) ? { data: null, error: { message: "Failed to fetch" } } : { data: single ? [db.rows[name]].flat()[0] : db.rows[name], error: null }).then(ok, no)
        : () => { if (prop === "maybeSingle") single = true; return q; },
    });
    return q;
  };
  const storage = { from: () => ({ createSignedUrls: async () => ({ data: null, error: { message: "Failed to fetch" } }) }) };
  return { supabase: { storage, from: answer, rpc: answer, auth: { getUser: async () => ({ data: { user: { id: "u1", email: "a@teste.test" } }, error: null }) } } };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ ...options, useParams: () => ({ slug: "caca-cores", numero: "2" }) }),
  Link: ({ children }: { children: ReactNode }) => <a href="#x">{children}</a>,
  Outlet: () => <p>Conteúdo do admin</p>,
  useNavigate: () => vi.fn(),
}));

import { Route as Painel } from "@/routes/_authenticated/painel";
import { Route as Jornada } from "@/routes/_authenticated/jornada.index";
import { Route as Nivel } from "@/routes/_authenticated/jornada.$numero";
import { Route as Biblioteca } from "@/routes/_authenticated/biblioteca";
import { Route as Favoritos } from "@/routes/_authenticated/favoritos";
import { Route as Evolucao } from "@/routes/_authenticated/evolucao";
import { Route as Filhos } from "@/routes/_authenticated/filhos";
import { Route as Ficha } from "@/routes/_authenticated/atividades.$slug";
import { Route as Brincar } from "@/routes/_authenticated/brincar.$slug";
import { Route as Admin } from "@/routes/_authenticated/admin";

const activity = {
  id: "a1", week_id: "w1", position: 1, title: "Caça às cores", slug: "caca-cores", description: "Procurar cores", objectives: "Atenção", preparation: "",
  materials: ["copo"], instructions: ["Olhe"], practical_tips: [], duration_minutes: 10, recommended_development_stage: "4 anos",
  weeks: { week_number: 9, title: "Semana 9", levels: { number: 2, title: "Exploradores" } }, activity_skills: [],
};
const flush = () => new Promise((r) => setTimeout(r, 30));
const RETRY = { name: "Tentar novamente" };

async function open(route: unknown) {
  const Page = (route as { component: ComponentType }).component;
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Page /></QueryClientProvider>);
  await act(flush);
}

beforeEach(() => {
  db.failing.clear();
  db.rows = {
    children: [{ id: "c1", nickname: "Lia", avatar_key: "raposa", interests: [], current_level_number: 2, start_date: "2026-01-01" }],
    activities: [activity],
    activity_sessions: [{ id: "s1", activity_id: "a1", completed_at: "2026-12-01T12:00:00Z", completion_status: "com_ajuda", interest_observation: null, mode: "fisico", notes: "Adorou", activities: activity }],
    favorites: [{ activity_id: "a1" }],
    levels: [{ id: "l2", number: 2, title: "Exploradores", description: "", objectives: "" }],
    weeks: [{ id: "w1", level_id: "l2", week_number: 9, title: "Semana das cores", objectives: "" }],
    level_summary: [{ level_id: "l2", published_count: 1 }],
    skills: [], activity_media: [], user_roles: [], has_premium: true, profiles: { display_name: "Ana" }, subscriptions: null,
  };
});
afterEach(() => { onlineManager.setOnline(true); });

describe("falha de leitura nas telas da família", () => {
  // tela, leitura que falha, página, texto enganoso que não pode aparecer, texto esperado depois de tentar novamente
  it.each([
    ["painel", "children", Painel, "Cadastre o perfil da criança", "Caça às cores"],
    ["painel", "activities", Painel, "Este nível ainda não tem brincadeiras disponíveis para você.", "Caça às cores"],
    ["painel", "activity_sessions", Painel, "0 de 1 brincadeiras do nível", "1 de 1 brincadeiras do nível"],
    ["jornada", "levels", Jornada, "Disponível", "Exploradores"],
    ["jornada", "level_summary", Jornada, "Em preparação", "Exploradores"],
    ["jornada", "has_premium", Jornada, "Premium", "Exploradores"],
    ["jornada", "activity_sessions", Jornada, "Exploradores", "Exploradores"],
    ["nível", "levels", Nivel, "Nível não encontrado", "Caça às cores"],
    ["nível", "weeks", Nivel, "Exploradores", "Caça às cores"],
    ["nível", "activities", Nivel, "Em preparação", "Caça às cores"],
    ["nível", "has_premium", Nivel, "Nível Premium", "Caça às cores"],
    ["favoritos", "favorites", Favoritos, "Nenhuma favorita ainda", "Caça às cores"],
    ["favoritos", "activities", Favoritos, "Nenhuma favorita ainda", "Caça às cores"],
    ["evolução", "activity_sessions", Evolucao, "Ainda não há registros", "Histórico"],
    ["evolução", "children", Evolucao, "Cadastre o perfil da criança", "Histórico"],
    ["filhos", "children", Filhos, "Nenhum perfil ainda", "1 de 3 perfis do seu plano"],
    ["filhos", "has_premium", Filhos, "1 de 1 perfis do seu plano", "1 de 3 perfis do seu plano"],
    ["biblioteca", "activities", Biblioteca, "Nenhuma brincadeira encontrada", "Caça às cores"],
    ["ficha", "activities", Ficha, "Atividade indisponível", "Caça às cores"],
    ["ficha", "children", Ficha, "Cadastre o perfil da criança", "Registros de Lia"],
    ["brincar", "activities", Brincar, "Atividade indisponível", "Caça às cores"],
  ])("%s: falha em %s avisa e se recupera", async (_tela, table, route, misleading, expected) => {
    db.failing.add(table);
    await open(route);
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByText(misleading)).toBeNull();
    db.failing.clear();
    fireEvent.click(screen.getByRole("button", RETRY));
    await act(flush);
    expect((await screen.findAllByText(expected))[0]).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it.each(["children", "activity_sessions", "favorites", "skills"])("biblioteca: falha em %s avisa, mas continua mostrando as brincadeiras", async (table) => {
    db.failing.add(table);
    await open(Biblioteca);
    expect(await screen.findByRole("alert")).toHaveTextContent("Parte dos dados não carregou");
    expect(await screen.findByText("Caça às cores")).toBeVisible();
  });

  it.each(["activity_sessions", "favorites", "activity_media"])("ficha: falha em %s avisa, mas continua mostrando a brincadeira", async (table) => {
    db.failing.add(table);
    await open(Ficha);
    expect(await screen.findByRole("alert")).toHaveTextContent("Parte desta ficha não carregou");
    expect(await screen.findByRole("heading", { name: "Caça às cores" })).toBeVisible();
  });

  it("ficha: não deixa favoritar sem saber se já é favorita", async () => {
    db.failing.add("favorites");
    await open(Ficha);
    expect(await screen.findByRole("button", { name: /Favorit/ })).toBeDisabled();
  });

  it("evolução: favoritas que não carregaram não viram zero", async () => {
    db.failing.add("favorites");
    await open(Evolucao);
    expect((await screen.findByText("Favoritas")).previousSibling).toHaveTextContent("—");
  });

  it("brincar: no fim, avisa se o perfil da criança não carregou", async () => {
    db.failing.add("children");
    await open(Brincar);
    fireEvent.click(await screen.findByRole("button", { name: "Começar" }));
    fireEvent.click(screen.getByRole("button", { name: "Terminar" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    db.failing.clear();
    fireEvent.click(screen.getByRole("button", RETRY));
    expect(await screen.findByRole("button", { name: "Registrar experiência" })).toBeVisible();
  });

  it.each([
    ["evolução", Evolucao, "Cadastre o perfil da criança", "Histórico"],
    ["administração", Admin, "Acesso restrito", "Acesso restrito"],
  ])("%s: conexão perdida durante a leitura avisa e se recupera sozinha", async (_tela, route, misleading, expected) => {
    onlineManager.setOnline(false);
    await open(route);
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByText(misleading)).toBeNull();
    await act(async () => { onlineManager.setOnline(true); await flush(); await flush(); });
    expect(await screen.findByText(expected)).toBeVisible();
  });

  it("sem nenhuma criança cadastrada, continua pedindo o cadastro", async () => {
    db.rows["children"] = [];
    await open(Evolucao);
    expect(await screen.findByText("Cadastre o perfil da criança")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("evolução: registro de brincadeira bloqueada continua visível, sem link vazio", async () => {
    const [done] = db.rows["activity_sessions"] as object[];
    db.rows["activity_sessions"] = [done, { ...done, id: "s2", activities: null, notes: "Lembrou de 3 objetos" }];
    await open(Evolucao);
    const blocked = await screen.findByText("Brincadeira indisponível no momento");
    expect(blocked.closest("a")).toBeNull();
    expect(screen.getByText("Lembrou de 3 objetos")).toBeVisible();
    expect(screen.getByText("Caça às cores").closest("a")).not.toBeNull();
    expect(screen.getAllByRole("link", { hidden: true }).length).toBe(1);
  });

  it("evolução: brincadeira bloqueada mostra o nome, sem link", async () => {
    const [done] = db.rows["activity_sessions"] as object[];
    db.rows["activity_sessions"] = [{ ...done, activity_id: "a2", activities: null }];
    db.rows["my_session_activity_titles"] = [{ activity_id: "a1", title: "Caça às cores" }, { activity_id: "a2", title: "Torre de copos" }];
    await open(Evolucao);
    expect((await screen.findByText("Torre de copos")).closest("a")).toBeNull();
    expect(screen.getByText("Indisponível no momento")).toBeVisible();
    expect(screen.queryByText("Caça às cores")).toBeNull();
    expect(screen.queryByText("Brincadeira indisponível no momento")).toBeNull();
  });

  it("evolução: se o nome não carregar, o histórico continua visível", async () => {
    const [done] = db.rows["activity_sessions"] as object[];
    db.rows["activity_sessions"] = [{ ...done, activities: null }];
    db.failing.add("my_session_activity_titles");
    await open(Evolucao);
    expect(await screen.findByText("Brincadeira indisponível no momento")).toBeVisible();
    expect(screen.getByText("Adorou")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([["ficha", Ficha], ["brincar", Brincar]])("%s: imagem sem link temporário fica oculta, sem ícone quebrado", async (_tela, route) => {
    const image = { media_type: "image", caption: "", video_provider: null, video_id: null };
    db.rows["activity_media"] = [
      { ...image, id: "m1", storage_path: "a1/1.png", alt_text: "Capa", is_cover: true, step_index: null, sort_order: 1 },
      { ...image, id: "m2", storage_path: "a1/2.png", alt_text: "Passo", is_cover: false, step_index: 0, sort_order: 2 },
    ];
    await open(route);
    expect(await screen.findByRole("heading", { name: "Caça às cores" })).toBeVisible();
    if (route === Brincar) fireEvent.click(screen.getByRole("button", { name: "Começar" }));
    await act(flush);
    expect(screen.getByText("Olhe")).toBeVisible();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByAltText("Passo")).toBeNull();
  });
});
