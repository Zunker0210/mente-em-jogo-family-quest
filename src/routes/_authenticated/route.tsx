import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { TermsGate } from "@/components/terms-gate";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    // Só o servidor recusando a sessão (4xx) leva ao login. Sem rede, servidor fora do ar ou excesso
    // de tentativas (429) mostram a tela de erro com "Tentar novamente".
    const status = error?.status ?? 0;
    if (error && (status < 400 || status === 429 || status >= 500)) throw error;
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: () => (
    <TermsGate>
      <AppShell>
        <Outlet />
      </AppShell>
    </TermsGate>
  ),
});
