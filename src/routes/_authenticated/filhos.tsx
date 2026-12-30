import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSelectedChild, type Child } from "@/lib/children";
import { useAccount } from "@/lib/account";
import { retryFailed } from "@/lib/content";
import { maxChildren } from "@/lib/rules";
import { AVATARS, ChildAvatar, type AvatarKey } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorBox, Loading, Empty } from "@/components/states";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/filhos")({
  head: () => ({ meta: [{ title: "Meus filhos — Mente em Jogo" }, { name: "description", content: "Gerencie os perfis infantis." }] }),
  component: Page,
});

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const schema = z.object({
  nickname: z.string().trim().min(1, "Informe um apelido").max(40, "Apelido muito longo"),
});

type Form = { nickname: string; birth_month: string; birth_year: string; avatar_key: AvatarKey; interests: string; current_level_number: string };
const empty: Form = { nickname: "", birth_month: "", birth_year: "", avatar_key: "raposa", interests: "", current_level_number: "1" };

function Page() {
  const { list, child, select, isLoading, query: kids } = useSelectedChild();
  const accountQ = useAccount();
  const account = accountQ.data;
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Child | "new" | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const limit = maxChildren(!!account?.isPremium);

  function open(c: Child | "new") {
    setEditing(c);
    setForm(
      c === "new"
        ? empty
        : {
            nickname: c.nickname,
            birth_month: c.birth_month ? String(c.birth_month) : "",
            birth_year: c.birth_year ? String(c.birth_year) : "",
            avatar_key: (c.avatar_key as AvatarKey) ?? "raposa",
            interests: c.interests.join(", "),
            current_level_number: String(c.current_level_number),
          },
    );
  }

  const save = useMutation({
    mutationFn: async () => {
      const p = schema.safeParse(form);
      if (!p.success) throw new Error(p.error.issues[0]?.message ?? "Dados inválidos");
      const year = form.birth_year ? Number(form.birth_year) : null;
      if (year && (year < 2000 || year > new Date().getFullYear())) throw new Error("Ano de nascimento inválido");
      const row = {
        nickname: p.data.nickname,
        birth_month: form.birth_month ? Number(form.birth_month) : null,
        birth_year: year,
        avatar_key: form.avatar_key,
        interests: form.interests.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10),
        current_level_number: Number(form.current_level_number),
      };
      if (editing === "new") {
        const { data, error } = await supabase.from("children").insert({ ...row, owner_user_id: account!.user.id }).select().single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase.from("children").update(row).eq("id", (editing as Child).id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (c) => {
      toast.success("Perfil salvo!");
      qc.invalidateQueries({ queryKey: ["children"] });
      if (editing === "new") select(c.id);
      setEditing(null);
    },
    // P0001: aviso escrito por nós no banco (limite de perfis do plano). Outros erros do banco são técnicos.
    onError: (e: Error & { code?: string }) => toast.error(e.code === "P0001" || e instanceof Error ? e.message : "Erro ao salvar"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("children").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil e registros excluídos.");
      qc.invalidateQueries({ queryKey: ["children"] });
    },
    onError: () => toast.error("Não foi possível excluir o perfil. Tente novamente."),
  });

  const retry = retryFailed(kids, accountQ);
  if (retry) return <ErrorBox message="Não foi possível carregar os perfis." onRetry={retry} />;
  if (isLoading || accountQ.isLoading) return <Loading />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Meus filhos</h1>
          <p className="text-muted-foreground">{list.length} de {limit} perfis do seu plano</p>
        </div>
        <Button className="rounded-full" onClick={() => open("new")} disabled={list.length >= limit}>
          <Plus className="h-4 w-4" /> Novo perfil
        </Button>
      </div>
      {list.length >= limit && !account?.isPremium && (
        <p className="rounded-2xl bg-sun/30 p-4 text-sm">O plano gratuito permite um perfil infantil. O Premium permite até três.</p>
      )}
      {list.length === 0 ? (
        <Empty title="Nenhum perfil ainda" action={<Button className="rounded-full" onClick={() => open("new")}>Cadastrar a primeira criança</Button>}>
          Só precisamos de um apelido. Nada de fotos ou nome completo.
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <div key={c.id} className={cn("rounded-3xl border bg-card p-5", c.id === child?.id && "border-primary ring-2 ring-primary/20")}>
              <div className="flex items-center gap-3">
                <ChildAvatar avatarKey={c.avatar_key} size="lg" />
                <div>
                  <h2 className="text-2xl font-bold">{c.nickname}</h2>
                  <p className="text-sm text-muted-foreground">Nível {c.current_level_number} · desde {new Date(c.start_date + "T12:00").toLocaleDateString("pt-BR")}</p>
                </div>
              </div>
              {c.interests.length > 0 && <p className="mt-3 text-sm">Gosta de: {c.interests.join(", ")}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {c.id !== child?.id && <Button size="sm" className="rounded-full" onClick={() => select(c.id)}>Selecionar</Button>}
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => open(c)}><Pencil className="h-4 w-4" /> Editar</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="rounded-full text-destructive"><Trash2 className="h-4 w-4" /> Excluir</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir o perfil de {c.nickname}?</AlertDialogTitle>
                      <AlertDialogDescription>Todo o histórico, anotações e favoritos deste perfil serão apagados definitivamente.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove.mutate(c.id)}>Excluir</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
          <DialogHeader><DialogTitle>{editing === "new" ? "Novo perfil" : "Editar perfil"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <div className="space-y-1.5">
              <Label htmlFor="nick">Apelido *</Label>
              <Input id="nick" value={form.nickname} maxLength={40} onChange={(e) => setForm({ ...form, nickname: e.target.value })} placeholder="Ex.: Lia" />
            </div>
            <div>
              <Label>Avatar</Label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {(Object.keys(AVATARS) as AvatarKey[]).map((k) => (
                  <button type="button" key={k} onClick={() => setForm({ ...form, avatar_key: k })} aria-pressed={form.avatar_key === k} aria-label={AVATARS[k].label}
                    className={cn("flex justify-center rounded-2xl border p-2", form.avatar_key === k && "border-primary bg-secondary")}>
                    <ChildAvatar avatarKey={k} />
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Mês de nascimento</Label>
                <Select value={form.birth_month} onValueChange={(v) => setForm({ ...form, birth_month: v })}>
                  <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                  <SelectContent>{MESES.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="year">Ano</Label>
                <Input id="year" inputMode="numeric" value={form.birth_year} maxLength={4} onChange={(e) => setForm({ ...form, birth_year: e.target.value.replace(/\D/g, "") })} placeholder="Opcional" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="int">Interesses (separados por vírgula)</Label>
              <Input id="int" value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} placeholder="dinossauros, música, carrinhos" />
            </div>
            <div className="space-y-1.5">
              <Label>Nível atual</Label>
              <Select value={form.current_level_number} onValueChange={(v) => setForm({ ...form, current_level_number: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Array.from({ length: 10 }, (_, i) => <SelectItem key={i} value={String(i + 1)}>Nível {i + 1}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full rounded-full" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
