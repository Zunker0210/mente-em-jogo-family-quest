import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo } from "@/components/logo";
import { Loading } from "@/components/states";

/** Requires explicit acceptance of the current Terms and Privacy versions. Errors never count as accepted. */
export function TermsGate({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ["terms-accepted"],
    retry: 2,
    // A new Terms or Privacy version published while the app is open reopens the gate.
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const [acc, ver, priv] = await Promise.all([
        supabase.rpc("has_accepted_current_terms"),
        supabase.rpc("current_terms_version"),
        supabase.rpc("current_privacy_version"),
      ]);
      if (acc.error) throw acc.error;
      if (ver.error) throw ver.error;
      if (priv.error) throw priv.error;
      return { accepted: !!acc.data, version: (ver.data as string | null) ?? "", privacyVersion: (priv.data as string | null) ?? "" };
    },
  });
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  async function accept() {
    if (!status.data?.version) return;
    setBusy(true);
    const { error } = await supabase.rpc("accept_current_terms", {
      p_version: status.data.version,
      ...(status.data.privacyVersion ? { p_privacy_version: status.data.privacyVersion } : {}),
    });
    setBusy(false);
    if (error) {
      if (error.code === "PT409") { toast.info("Os Termos ou a Política de Privacidade foram atualizados. Confira a versão mais recente."); setChecked(false); void status.refetch(); return; }
      toast.error("Não foi possível registrar agora. Tente novamente."); return;
    }
    qc.setQueryData(["terms-accepted"], { ...status.data, accepted: true });
  }

  if (status.isLoading) return <Loading />;
  if (status.data?.accepted) return <>{children}</>;

  const Shell = ({ children: c }: { children: ReactNode }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-4">
      <div className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-6 shadow-soft"><Logo />{c}</div>
    </div>
  );

  if (status.isError)
    return (
      <Shell>
        <h1 className="text-2xl font-extrabold">Não conseguimos carregar agora</h1>
        <p className="text-sm">Houve uma falha passageira ao verificar os Termos de Uso. Verifique sua conexão e tente de novo.</p>
        <div className="flex flex-wrap gap-2">
          <Button className="rounded-full" onClick={() => status.refetch()} disabled={status.isFetching}>{status.isFetching ? "Tentando…" : "Tentar novamente"}</Button>
          <Button variant="ghost" className="rounded-full" onClick={() => supabase.auth.signOut()}>Sair</Button>
        </div>
      </Shell>
    );

  return (
    <Shell>
      <h1 className="text-2xl font-extrabold">Termos de Uso e Privacidade</h1>
      <p className="text-sm">Para continuar, leia e aceite os Termos de Uso (versão {status.data?.version}) e conheça a Política de Privacidade (versão {status.data?.privacyVersion}) do Mente em Jogo.</p>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={checked} onCheckedChange={(c) => setChecked(!!c)} className="mt-0.5" />
        <span>Li e aceito os <Link to="/termos" target="_blank" className="font-semibold text-primary underline">Termos de Uso</Link> e estou ciente da <Link to="/privacidade" target="_blank" className="font-semibold text-primary underline">Política de Privacidade</Link>.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-full" disabled={!checked || busy} onClick={accept}>{busy ? "Registrando…" : "Aceitar e continuar"}</Button>
        <Button variant="ghost" className="rounded-full" onClick={() => supabase.auth.signOut()}>Sair</Button>
      </div>
    </Shell>
  );
}
