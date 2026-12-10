import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ users: vi.fn(), user: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (value: unknown): unknown => value;
    const chain = {
      middleware: () => chain,
      inputValidator: (fn: (value: unknown) => unknown) => {
        validate = fn;
        return chain;
      },
      handler:
        (fn: (input: { data: unknown; context: unknown }) => unknown) =>
        async (input: { data?: unknown; context: unknown }) =>
          fn({ ...input, data: validate(input.data) }),
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { auth: { admin: { listUsers: mocks.users, getUserById: mocks.user } } },
}));
import { setTestPremium, listGrantedPremiums } from "./admin.functions";

type Subscription = {
  id: string;
  plan_code: string;
  current_period_end: string | null;
  updated_at: string;
};
function setup(current: Subscription | null, admin = true) {
  const read = vi.fn().mockResolvedValue({ data: current, error: null });
  const save = vi.fn().mockResolvedValue({ data: [{ id: "s" }], error: null });
  const update = vi.fn(() => ({ eq: () => ({ eq: () => ({ select: save }) }) }));
  const remove = vi.fn().mockResolvedValue({ error: null });
  const insert = vi.fn().mockResolvedValue({ error: null });
  const range = vi.fn().mockResolvedValue({ data: [], error: null });
  const table = {
    select: () => ({ eq: () => ({ maybeSingle: read, order: () => ({ range }) }) }),
    update,
    delete: () => ({ eq: remove }),
    insert,
  };
  const context = {
    userId: "admin",
    supabase: {
      rpc: vi.fn().mockResolvedValue({ data: admin, error: null }),
      from: vi.fn(() => table),
    },
  };
  return { context, read, save, update, remove, insert };
}
const grant = setTestPremium as unknown as (input: {
  data: unknown;
  context: unknown;
}) => Promise<{ kind: string; currentPeriodEnd?: string | null; version?: string }>;
const list = listGrantedPremiums as unknown as (input: { context: unknown }) => Promise<unknown>;
const row = (end: string | null): Subscription => ({
  id: "s",
  plan_code: "premium",
  current_period_end: end,
  updated_at: "2026-10-31T21:00:00Z",
});
const input = { email: "teste@example.com", grant: true, days: 30 };

describe("handler admin Premium (Cloud simulado)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T21:00:00Z"));
    mocks.users.mockResolvedValue({
      data: { users: [{ id: "target", email: input.email }] },
      error: null,
    });
  });
  afterEach(() => vi.useRealTimers());
  it("soma uma renovação ao vencimento futuro", async () => {
    const s = setup(row("2027-02-08T21:00:00Z"));
    const result = await grant({ data: input, context: s.context });
    expect(result.currentPeriodEnd).toBe("2027-03-10T21:00:00.000Z");
    expect(s.update).toHaveBeenCalledWith(
      expect.objectContaining({ current_period_end: result.currentPeriodEnd }),
    );
  });
  it("renova vencido a partir de agora", async () => {
    const s = setup(row("2026-11-30T21:00:00Z"));
    expect((await grant({ data: input, context: s.context })).currentPeriodEnd).toBe(
      "2027-01-08T21:00:00.000Z",
    );
  });
  it("sem data limite exige confirmação antes de qualquer gravação", async () => {
    const s = setup(row(null));
    const result = await grant({ data: input, context: s.context });
    expect(result.kind).toBe("confirmation");
    expect(result.version).toBe(row(null).updated_at);
    expect(s.update).not.toHaveBeenCalled();
    expect(s.insert).not.toHaveBeenCalled();
    expect(
      (await grant({ data: { ...input, confirmedVersion: result.version }, context: s.context }))
        .kind,
    ).toBe("saved");
  });
  it("confirmação desatualizada exige nova confirmação", async () => {
    const s = setup(row(null));
    expect(
      (await grant({ data: { ...input, confirmedVersion: "antiga" }, context: s.context })).kind,
    ).toBe("confirmation");
    expect(s.update).not.toHaveBeenCalled();
  });
  it("prazo vira ilimitado sem exigir confirmação", async () => {
    const s = setup(row("2027-02-08T21:00:00Z"));
    expect(
      (await grant({ data: { ...input, days: null }, context: s.context })).currentPeriodEnd,
    ).toBeNull();
    expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ current_period_end: null }));
  });
  it("remover apaga, não altera status", async () => {
    const s = setup(row(null));
    expect((await grant({ data: { ...input, grant: false }, context: s.context })).kind).toBe(
      "removed",
    );
    expect(s.remove).toHaveBeenCalledWith("user_id", "target");
    expect(s.update).not.toHaveBeenCalled();
  });
  it("concessão e lista recusam não-admin antes de acessar contas", async () => {
    const s = setup(null, false);
    mocks.users.mockClear();
    await expect(grant({ data: input, context: s.context })).rejects.toThrow("Acesso negado");
    await expect(list({ context: s.context })).rejects.toThrow("Acesso negado");
    expect(mocks.users).not.toHaveBeenCalled();
    expect(s.context.supabase.from).not.toHaveBeenCalled();
  });
  it("conflito concorrente relê e soma ao novo vencimento", async () => {
    const s = setup(row("2027-02-08T21:00:00Z"));
    s.save.mockResolvedValueOnce({ data: [], error: null });
    s.read
      .mockResolvedValueOnce({ data: row("2027-02-08T21:00:00Z"), error: null })
      .mockResolvedValueOnce({ data: row("2027-03-10T21:00:00Z"), error: null });
    expect((await grant({ data: input, context: s.context })).currentPeriodEnd).toBe(
      "2027-04-09T21:00:00.000Z",
    );
    expect(s.update).toHaveBeenCalledTimes(2);
  });
});
