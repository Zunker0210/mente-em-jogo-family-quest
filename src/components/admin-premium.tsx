import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { setTestPremium, listGrantedPremiums } from "@/lib/admin.functions";
import { premiumDate, premiumInput, premiumSituation } from "@/lib/admin-premium";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import type { z } from "zod";

const OPTIONS = [
  ["30", "30 dias"],
  ["90", "90 dias"],
  ["180", "6 meses (180 dias)"],
  ["365", "1 ano (365 dias)"],
  ["none", "Sem data limite"],
] as const;
function Duration({
  value,
  onChange,
  disabled,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  id: string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-semibold">
        Prazo
      </label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} className="w-full sm:w-52">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPTIONS.map(([v, label]) => (
            <SelectItem key={v} value={v}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
const toDays = (value: string) => (value === "none" ? null : Number(value));
type Action =
  | { kind: "renew"; email: string }
  | { kind: "remove"; email: string }
  | { kind: "indefinite"; email: string; version: string; end: string; days: number | null };

export function AdminPremium() {
  const queryClient = useQueryClient();
  const list = useServerFn(listGrantedPremiums);
  const grant = useServerFn(setTestPremium);
  const subscriptions = useQuery({
    queryKey: ["admin-premiums"],
    queryFn: () => list(),
    refetchInterval: 60_000,
  });
  const [email, setEmail] = useState("");
  const [duration, setDuration] = useState("90");
  const [renewDuration, setRenewDuration] = useState("90");
  const [action, setAction] = useState<Action | null>(null);
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: (input: { data: z.output<typeof premiumInput> }) => grant(input),
    onSuccess: (result, vars) => {
      if (result.kind === "confirmation" && result.currentPeriodEnd) {
        setAction({
          kind: "indefinite",
          email: result.email,
          version: result.version,
          end: result.currentPeriodEnd,
          days: vars.data.days,
        });
        return;
      }
      setAction(null);
      if (result.kind === "removed") toast.success("Premium removido");
      else if (result.kind === "saved")
        toast.success(
          `Premium concedido a ${result.email} ${result.currentPeriodEnd ? `até ${premiumDate(result.currentPeriodEnd)}` : "sem data limite"}`,
        );
      for (const key of ["admin-premiums", "admin-stats", "account", "audit"])
        void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Erro"),
    onSettled: () => {
      sending.current = false;
    },
  });
  function run(input: z.input<typeof premiumInput>) {
    if (sending.current) return;
    const parsed = premiumInput.safeParse(input);
    if (!parsed.success) {
      toast.error("Informe um e-mail válido e um prazo permitido.");
      return;
    }
    sending.current = true;
    mutation.mutate({ data: parsed.data });
  }
  const busy = mutation.isPending;
  const validEmail = premiumInput.shape.email.safeParse(email).success;
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-bold">Premium de teste</h2>
      <p className="text-sm text-muted-foreground">
        Escolha o prazo e conceda Premium a uma conta pelo e-mail. A renovação soma o prazo ao
        vencimento futuro, sem encurtar o acesso.
      </p>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run({ email, grant: true, days: toDays(duration) });
        }}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <label htmlFor="premium-email" className="text-sm font-semibold">
            E-mail
          </label>
          <Input
            id="premium-email"
            type="email"
            required
            maxLength={255}
            placeholder="email@exemplo.com"
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Duration id="premium-duration" value={duration} onChange={setDuration} disabled={busy} />
        <Button type="submit" className="shrink-0 rounded-full" disabled={busy || !validEmail}>
          {busy ? "Concedendo…" : "Conceder Premium"}
        </Button>
      </form>
      <h3 className="mt-7 text-lg font-bold">Premium concedidos</h3>
      {subscriptions.isPending ? (
        <p role="status" className="mt-3 text-sm">
          Carregando assinaturas…
        </p>
      ) : subscriptions.isError ? (
        <div role="alert" className="mt-3">
          <p>Não foi possível carregar as assinaturas.</p>
          <Button variant="outline" onClick={() => void subscriptions.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : !subscriptions.data?.length ? (
        <p className="mt-3 text-sm text-muted-foreground">Nenhum Premium concedido.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Premium concedidos, ordenados por vencimento</caption>
            <thead>
              <tr className="border-b">
                {["E-mail", "Concedido em", "Vence em", "Situação", "Ações"].map((t) => (
                  <th key={t} className="px-2 py-3 font-semibold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {subscriptions.data.map((sub) => {
                const state = premiumSituation(sub.currentPeriodEnd);
                return (
                  <tr key={sub.userId} className="border-b last:border-0">
                    <td className="px-2 py-3">{sub.email}</td>
                    <td className="whitespace-nowrap px-2 py-3">{premiumDate(sub.grantedAt)}</td>
                    <td className="whitespace-nowrap px-2 py-3">
                      {sub.currentPeriodEnd ? premiumDate(sub.currentPeriodEnd) : "Sem data limite"}
                    </td>
                    <td className="whitespace-nowrap px-2 py-3">
                      <Badge variant={state.kind === "expired" ? "destructive" : "secondary"}>
                        {state.label}
                      </Badge>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            setRenewDuration("90");
                            setAction({ kind: "renew", email: sub.email });
                          }}
                        >
                          Renovar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setAction({ kind: "remove", email: sub.email })}
                        >
                          Remover
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AlertDialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action?.kind === "remove"
                ? "Remover Premium?"
                : action?.kind === "indefinite"
                  ? "Definir prazo do Premium?"
                  : "Renovar Premium"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {action?.kind === "remove"
                ? `Remover o Premium de ${action.email}? O registro da assinatura será apagado. Os perfis infantis e históricos serão preservados.`
                : action?.kind === "indefinite"
                  ? `Este usuário tem Premium sem data limite. Definir vencimento em ${premiumDate(action.end)}?`
                  : `Escolha o prazo para ${action?.email ?? ""}. Se o vencimento ainda estiver no futuro, o prazo será somado a ele.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {action?.kind === "renew" && (
            <Duration
              id="renew-duration"
              value={renewDuration}
              onChange={setRenewDuration}
              disabled={busy}
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button
              disabled={busy}
              onClick={() => {
                if (!action) return;
                if (action.kind === "remove")
                  run({ email: action.email, grant: false, days: null });
                else if (action.kind === "renew")
                  run({ email: action.email, grant: true, days: toDays(renewDuration) });
                else
                  run({
                    email: action.email,
                    grant: true,
                    days: action.days,
                    confirmedVersion: action.version,
                  });
              }}
            >
              {busy
                ? "Aguarde…"
                : action?.kind === "remove"
                  ? "Remover Premium"
                  : action?.kind === "indefinite"
                    ? "Definir vencimento"
                    : "Renovar Premium"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
