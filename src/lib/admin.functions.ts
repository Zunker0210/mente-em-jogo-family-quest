import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Concede ou remove Premium de teste. Só administradores (verificado no banco).
export const setTestPremium = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(255), grant: z.boolean(), days: z.number().int().min(1).max(365).default(30) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let target: string | undefined;
    for (let page = 1; page <= 20 && !target; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw new Error("Falha ao buscar usuário");
      target = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id;
      if (list.users.length < 200) break;
    }
    if (!target) throw new Error("Nenhuma conta com esse e-mail");
    if (data.grant) {
      const end = new Date(Date.now() + data.days * 86400000).toISOString();
      const { error } = await context.supabase.from("subscriptions").upsert(
        { user_id: target, plan_code: "premium", status: "trialing", provider: "admin", current_period_end: end, granted_by_admin: context.userId, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("subscriptions").delete().eq("user_id", target);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
