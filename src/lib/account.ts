import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: async () => {
    const { data: u, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;
    const user = u.user;
    if (!user) return null;
    const [roles, premium, profile, sub] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase.rpc("has_premium", { _user_id: user.id }),
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    // Falha de leitura é erro: nunca vira "não é administrador" nem "plano Gratuito".
    const error = roles.error ?? premium.error ?? profile.error ?? sub.error;
    if (error) throw error;
    return {
      user,
      isAdmin: (roles.data ?? []).some((r) => r.role === "admin"),
      isPremium: !!premium.data,
      displayName: profile.data?.display_name ?? user.email?.split("@")[0] ?? "",
      subscription: sub.data,
    };
  },
});

export function useAccount() {
  return useQuery(accountQuery);
}
