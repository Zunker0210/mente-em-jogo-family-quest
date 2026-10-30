import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Mente em Jogo" },
      { name: "description", content: "Defina uma nova senha para sua conta." },
      { property: "og:title", content: "Nova senha — Mente em Jogo" },
      { property: "og:description", content: "Redefinição de senha." },
    ],
  }),
  component: Page,
});

function Page() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { toast.error("A senha precisa de pelo menos 8 caracteres"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { toast.error(error.message); return; }
    toast.success("Senha atualizada!");
    navigate({ to: "/painel" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-sky px-4">
      <form onSubmit={save} className="w-full max-w-md space-y-4 rounded-3xl bg-card p-8 shadow-soft">
        <Logo />
        <h1 className="text-2xl font-extrabold">Escolha uma nova senha</h1>
        <div className="space-y-1.5">
          <Label htmlFor="pw">Nova senha</Label>
          <Input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        <Button type="submit" className="w-full rounded-full">Salvar senha</Button>
      </form>
    </div>
  );
}
