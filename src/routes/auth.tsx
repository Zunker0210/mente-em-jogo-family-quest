import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: "cadastro" | "recuperar" } =>
    s["modo"] === "cadastro" || s["modo"] === "recuperar" ? { modo: s["modo"] } : {},
  head: () => ({
    meta: [
      { title: "Entrar — Mente em Jogo" },
      { name: "description", content: "Entre ou crie sua conta de responsável no Mente em Jogo." },
      { property: "og:title", content: "Entrar — Mente em Jogo" },
      { property: "og:description", content: "Acesse a jornada de brincadeiras da sua família." },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("E-mail inválido").max(255),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(72),
});

function AuthPage() {
  const { modo } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "cadastro" | "recuperar">(modo ?? "entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/painel", replace: true });
    });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "recuperar") {
        const em = z.string().email().safeParse(email.trim());
        if (!em.success) { toast.error("E-mail inválido"); return; }
        const { error } = await supabase.auth.resetPasswordForEmail(em.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("Enviamos um link para redefinir sua senha. Confira sua caixa de entrada.");
        return;
      }
      const parsed = schema.safeParse({ email, password });
      if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Dados inválidos"); return; }
      if (mode === "cadastro") {
        if (!terms) { toast.error("Para criar a conta, aceite os Termos de Uso."); return; }
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: { emailRedirectTo: window.location.origin + "/painel", data: { display_name: name.trim().slice(0, 80) } },
        });
        if (error) throw error;
        if (data.session) {
          // Explicit checkbox just ticked: record it bound to the version shown now (server re-checks version).
          const [ver, priv] = await Promise.all([supabase.rpc("current_terms_version"), supabase.rpc("current_privacy_version")]);
          if (!ver.error && ver.data && !priv.error)
            await supabase.rpc("accept_current_terms", { p_version: ver.data, ...(priv.data ? { p_privacy_version: priv.data } : {}) });
        } else {
          setSent("Conta criada! Enviamos um e-mail de confirmação. Clique no link para entrar.");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword(parsed.data);
        if (error) throw error;
      }
      navigate({ to: "/painel" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      toast.error(msg.includes("Invalid login") ? "E-mail ou senha incorretos." : msg);
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "apple") {
    const res = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/auth" });
    if (res.error) { toast.error("Não foi possível entrar agora."); return; }
    if (res.redirected) return;
    navigate({ to: "/painel" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-sky px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-card p-8 shadow-soft">
        <Logo />
        <h1 className="mt-6 text-3xl font-extrabold">
          {mode === "entrar" ? "Que bom te ver!" : mode === "cadastro" ? "Criar conta" : "Recuperar senha"}
        </h1>
        {sent ? (
          <p className="mt-4 rounded-2xl bg-accent p-4 text-accent-foreground">{sent}</p>
        ) : (
          <>
            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === "cadastro" && (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Seu nome</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              {mode !== "recuperar" && (
                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <Input id="password" type="password" autoComplete={mode === "cadastro" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              )}
              {mode === "cadastro" && (
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox checked={terms} onCheckedChange={(c) => setTerms(!!c)} className="mt-0.5" aria-label="Aceito os Termos de Uso" />
                  <span>Li e aceito os <Link to="/termos" target="_blank" className="font-semibold text-primary underline">Termos de Uso</Link> e estou ciente da <Link to="/privacidade" target="_blank" className="font-semibold text-primary underline">Política de Privacidade</Link>.</span>
                </label>
              )}
              <Button type="submit" className="w-full rounded-full" size="lg" disabled={busy}>
                {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : mode === "cadastro" ? "Criar conta" : "Enviar link"}
              </Button>
            </form>
            {mode !== "recuperar" && (
              <div className="mt-4 space-y-2">
                <Button variant="outline" className="w-full rounded-full" onClick={() => social("google")}>Continuar com Google</Button>
                <Button variant="outline" className="w-full rounded-full" onClick={() => social("apple")}>Continuar com Apple</Button>
              </div>
            )}
          </>
        )}
        <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
          {mode !== "entrar" && <button className="font-semibold text-primary" onClick={() => { setMode("entrar"); setSent(null); }}>Já tenho conta</button>}
          {mode !== "cadastro" && <button className="font-semibold text-primary" onClick={() => { setMode("cadastro"); setSent(null); }}>Criar conta</button>}
          {mode === "entrar" && <button className="text-muted-foreground" onClick={() => setMode("recuperar")}>Esqueci a senha</button>}
        </div>
      </div>
    </div>
  );
}
