import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";

// Banco simulado: cada tabela responde com seus dados, ou com erro se estiver em `failing`.
const db = vi.hoisted(() => ({ rows: {} as Record<string, unknown>, failing: new Set<string>() }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = (name: string) => {
    const q: unknown = new Proxy({}, {
      get: (_t, prop) => prop === "then"
        ? (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) =>
            Promise.resolve(db.failing.has(name) ? { data: null, error: { message: "Failed to fetch" } } : { data: db.rows[name], error: null }).then(ok, no)
        : () => q,
    });
    return q;
  };
  return { supabase: { from: answer, rpc: answer } };
});
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => options,
  Link: ({ children }: { children: ReactNode }) => <a href="#x">{children}</a>,
}));
vi.mock("@/components/public-layout", () => ({ PublicLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/admin-premium", () => ({ AdminPremium: () => <input aria-label="E-mail da conta" /> }));

import { LegalPage } from "@/components/legal-page";
import { Route as Visao } from "@/routes/_authenticated/admin.index";
import { Route as Atividades } from "@/routes/_authenticated/admin.atividades.index";
import { Route as Niveis } from "@/routes/_authenticated/admin.niveis";

const page = (route: unknown) => (route as { component: ComponentType }).component;
const Termos = () => <LegalPage settingKey="terms" />;
const show = (Page: ComponentType) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Page /></QueryClientProvider>);
const retry = () => fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

beforeEach(() => {
  db.failing.clear();
  db.rows = {
    site_settings: { value_json: { title: "Termos de uso", body: "Texto vigente", version: "1" } },
    admin_stats: { users: 7 },
    admin_audit_logs: [{ id: "l1", action: "grant", entity_type: "subscription", created_at: "2026-12-01T12:00:00Z" }],
    activities: [{ id: "a1", title: "Caça às cores", status: "published", position: 1, weeks: { week_number: 9, levels: { number: 2 } }, activity_media: [], activity_skills: [] }],
    levels: [{ id: "l2", number: 2, title: "Exploradores", description: "", objectives: "", status: "published" }],
    weeks: [], level_summary: [],
  };
});
afterEach(() => { onlineManager.setOnline(true); });

describe("falha de leitura nas páginas legais e do admin", () => {
  // tela, leitura que falha, página, texto enganoso que não pode aparecer, texto esperado depois de tentar novamente
  it.each([
    ["termos", "site_settings", Termos, null, "Texto vigente"],
    ["visão geral", "admin_stats", page(Visao), null, "Usuários"],
    ["visão geral", "admin_audit_logs", page(Visao), "Nenhuma ação registrada ainda.", "grant · subscription"],
    ["atividades", "activities", page(Atividades), "0 atividades", "Caça às cores"],
    ["níveis", "levels", page(Niveis), null, /Nível 2 · Exploradores/],
  ])("%s: falha em %s avisa e se recupera", async (_tela, table, Page, misleading, expected) => {
    db.failing.add(table);
    show(Page);
    expect(await screen.findByRole("alert")).toBeVisible();
    if (misleading) expect(screen.queryByText(misleading)).toBeNull();
    db.failing.clear();
    retry();
    expect(await screen.findByText(expected)).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("termos: documento que não existe avisa em vez de ficar em branco", async () => {
    db.rows["site_settings"] = null;
    show(Termos);
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("termos: conexão perdida durante a leitura avisa e se recupera sozinha", async () => {
    onlineManager.setOnline(false);
    show(Termos);
    expect(await screen.findByRole("alert")).toBeVisible();
    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText("Texto vigente")).toBeVisible();
  });

  it("visão geral: tentar novamente não apaga o que foi digitado no Premium", async () => {
    db.failing.add("admin_stats");
    show(page(Visao));
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText("E-mail da conta"), { target: { value: "a@teste.test" } });
    db.failing.clear();
    retry();
    expect(await screen.findByText("Usuários")).toBeVisible();
    expect(screen.getByLabelText("E-mail da conta")).toHaveValue("a@teste.test");
  });

  it("visão geral: auditoria realmente vazia continua dizendo que não há ações", async () => {
    db.rows["admin_audit_logs"] = [];
    show(page(Visao));
    expect(await screen.findByText("Nenhuma ação registrada ainda.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
