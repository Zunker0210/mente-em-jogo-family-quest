import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo } from "@/components/logo";

/** Asks signed-in users (email, Google or Apple) to accept the current Terms version once. Records go through a DB function. */
export function TermsGate({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ["terms-accepted"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_accepted_current_terms");
      if (error) return true; // never lock users out on a technical failure
      return !!data;
    },
  });
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    const { error } = await supabase.rpc("accept_current_terms");
    setBusy(false);
    if (error) { toast.error("Não foi possível registrar agora. Tente novamente."); return; }
    qc.setQueryData(["terms-accepted"], true);
  }

  // Signup form already collected the checkbox: record it automatically on the first session.
  useEffect(() => {
    if (status.data !== false) return;
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.user_metadata?.["terms_accepted_at_signup"] === true) void accept();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.data]);

  if (status.data !== false) return <>{children}</>;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-4">
      <div className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-6 shadow-soft">
        <Logo />
        <h1 className="text-2xl font-extrabold">Termos de Uso atualizados</h1>
        <p className="text-sm">Para continuar, leia e aceite os Termos de Uso e conheça a Política de Privacidade do Mente em Jogo.</p>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={checked} onCheckedChange={(c) => setChecked(!!c)} className="mt-0.5" />
          <span>Li e aceito os <Link to="/termos" target="_blank" className="font-semibold text-primary underline">Termos de Uso</Link> e estou ciente da <Link to="/privacidade" target="_blank" className="font-semibold text-primary underline">Política de Privacidade</Link>.</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button className="rounded-full" disabled={!checked || busy} onClick={accept}>{busy ? "Registrando…" : "Aceitar e continuar"}</Button>
          <Button variant="ghost" className="rounded-full" onClick={() => supabase.auth.signOut()}>Sair</Button>
        </div>
      </div>
    </div>
  );
}
