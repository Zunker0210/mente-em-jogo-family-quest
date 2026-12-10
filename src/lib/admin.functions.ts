import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { premiumInput, renewedEnd, comparePremiumEnds } from "./admin-premium";

// Só administradores: a confirmação e a renovação também são verificadas no servidor.
export const setTestPremium = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => premiumInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let target: string | undefined;
    for (let page = 1; !target; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error) throw new Error("Falha ao buscar usuário");
      target = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id;
      if (list.users.length < 200) break;
    }
    if (!target) throw new Error("Nenhuma conta com esse e-mail");
    if (!data.grant) {
      const { error } = await context.supabase.from("subscriptions").delete().eq("user_id", target);
      if (error) throw new Error(error.message);
      return { kind: "removed" as const, email: data.email };
    }
    // Compare-and-swap: não sobrescrever uma renovação concorrente com um prazo menor.
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: current, error: readError } = await context.supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", target)
        .maybeSingle();
      if (readError) throw new Error(readError.message);
      const now = Date.now();
      const end = renewedEnd(current?.current_period_end ?? null, data.days, now);
      if (
        current?.plan_code === "premium" &&
        current.current_period_end === null &&
        data.days !== null &&
        data.confirmedVersion !== current.updated_at
      ) {
        return {
          kind: "confirmation" as const,
          email: data.email,
          currentPeriodEnd: end,
          version: current.updated_at,
        };
      }
      const values = {
        user_id: target,
        plan_code: "premium",
        status: "trialing",
        provider: "admin",
        current_period_end: end,
        granted_by_admin: context.userId,
        updated_at: new Date(
          Math.max(now, current ? Date.parse(current.updated_at) + 1 : now),
        ).toISOString(),
      };
      if (current) {
        const { data: saved, error } = await context.supabase
          .from("subscriptions")
          .update(values)
          .eq("id", current.id)
          .eq("updated_at", current.updated_at)
          .select("id");
        if (error) throw new Error(error.message);
        if (!saved?.length) continue;
      } else {
        const { error } = await context.supabase.from("subscriptions").insert(values);
        if (error?.code === "23505") continue;
        if (error) throw new Error(error.message);
      }
      return { kind: "saved" as const, email: data.email, currentPeriodEnd: end };
    }
    throw new Error("A assinatura foi alterada durante a operação. Tente novamente.");
  });

export const listGrantedPremiums = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result: {
      userId: string;
      email: string;
      grantedAt: string;
      currentPeriodEnd: string | null;
      status: string;
    }[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data: rows, error } = await context.supabase
        .from("subscriptions")
        .select("user_id,updated_at,current_period_end,status")
        .eq("provider", "admin")
        .order("user_id")
        .range(offset, offset + 99);
      if (error) throw new Error("Falha ao buscar assinaturas");
      // Páginas limitadas e consultas sequenciais para não disparar chamadas sem limite.
      for (const row of rows ?? []) {
        const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(
          row.user_id,
        );
        if (userError || !user.user.email) throw new Error("Falha ao buscar usuário");
        result.push({
          userId: row.user_id,
          email: user.user.email,
          grantedAt: row.updated_at,
          currentPeriodEnd: row.current_period_end,
          status: row.status,
        });
      }
      if (!rows || rows.length < 100) break;
    }
    return result.sort(comparePremiumEnds);
  });
