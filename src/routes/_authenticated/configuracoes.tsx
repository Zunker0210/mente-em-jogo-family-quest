import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/lib/account";
import { deleteMyAccount } from "@/lib/account.functions";
import { retryFailed } from "@/lib/content";
import { ErrorBox } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — Mente em Jogo" }, { name: "description", content: "Dados da conta e privacidade." }] }),
  component: Page,
});

function Page() {
  const account = useAccount();
  const { data } = account;
  const retry = retryFailed(account);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useServerFn(deleteMyAccount);
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  useEffect(() => setName(data?.displayName ?? ""), [data?.displayName]);

  async function saveName() {
    const { error } = await supabase.from("profiles").update({ display_name: name.trim().slice(0, 80), updated_at: new Date().toISOString() }).eq("id", data!.user.id);
    if (error) { toast.error("Não foi possível salvar."); return; }
    toast.success("Dados atualizados");
    qc.invalidateQueries({ queryKey: ["account"] });
  }
  async function savePw() {
    if (pw.length < 8) { toast.error("A nova senha precisa de pelo menos 8 caracteres"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: current } as { password: string });
    if (error) { toast.error(error.message); return; }
    toast.success("Senha alterada");
    setPw("");
    setCurrent("");
  }
  async function deleteAccount() {
    try {
      await del();
      qc.clear();
      await supabase.auth.signOut();
      toast.success("Conta excluída.");
      navigate({ to: "/", replace: true });
    } catch {
      toast.error("Não foi possível excluir a conta.");
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-3xl font-extrabold">Configurações</h1>
      <section className="space-y-3 rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-bold">Seus dados</h2>
        {retry ? <ErrorBox message="Não foi possível carregar seus dados." onRetry={retry} /> : (
          <>
            <p className="text-sm text-muted-foreground">E-mail: {data?.user.email}</p>
            <div className="space-y-1.5"><Label htmlFor="n">Nome</Label><Input id="n" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></div>
            <Button className="rounded-full" onClick={saveName} disabled={!data}>Salvar</Button>
          </>
        )}
      </section>
      <section className="space-y-3 rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-bold">Alterar senha</h2>
        <div className="space-y-1.5"><Label htmlFor="c">Senha atual</Label><Input id="c" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="p">Nova senha</Label><Input id="p" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Button variant="outline" className="rounded-full" onClick={savePw}>Alterar senha</Button>
      </section>
      <section className="space-y-3 rounded-3xl border border-destructive/40 bg-card p-5">
        <h2 className="text-xl font-bold">Privacidade</h2>
        <p className="text-sm text-muted-foreground">Ao excluir a conta, apagamos seus dados, os perfis infantis, todos os registros e favoritos.</p>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="destructive" className="rounded-full">Excluir minha conta</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir a conta definitivamente?</AlertDialogTitle>
              <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={deleteAccount}>Excluir tudo</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  );
}
