import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { COMPLETION_LABEL, INTEREST_LABEL } from "@/lib/rules";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { cn } from "@/lib/utils";

type Completion = keyof typeof COMPLETION_LABEL;
type Interest = keyof typeof INTEREST_LABEL;

export function RegisterSessionDialog({
  childId,
  childName,
  activityId,
  trigger,
  onDone,
}: {
  childId: string;
  childName: string;
  activityId: string;
  trigger: React.ReactNode;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [interest, setInterest] = useState<Interest | null>(null);
  const [notes, setNotes] = useState("");
  const qc = useQueryClient();

  const save = useMutation({
    mutationFn: async () => {
      if (!completion) throw new Error("Escolha como foi a brincadeira.");
      const { error } = await supabase.from("activity_sessions").insert({
        child_id: childId,
        activity_id: activityId,
        mode: "fisico",
        completion_status: completion,
        interest_observation: interest,
        notes: notes.trim().slice(0, 2000) || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Registro salvo! Que bom que brincaram juntos.");
      qc.invalidateQueries({ queryKey: ["sessions", childId] });
      setOpen(false);
      setCompletion(null);
      setInterest(null);
      setNotes("");
      onDone?.();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar."),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>Como foi com {childName}?</DialogTitle>
          <DialogDescription>Observações informais, só para você acompanhar. Não é uma avaliação.</DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-bold">Autonomia observada</legend>
          {(Object.keys(COMPLETION_LABEL) as Completion[]).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => setCompletion(k)}
              aria-pressed={completion === k}
              className={cn("w-full rounded-2xl border p-3 text-left font-semibold transition", completion === k ? "border-primary bg-secondary" : "hover:bg-muted")}
            >
              {COMPLETION_LABEL[k]}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Interesse da criança (opcional)</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(INTEREST_LABEL) as Interest[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setInterest(interest === k ? null : k)}
                aria-pressed={interest === k}
                className={cn("rounded-full border px-4 py-2 text-sm font-semibold", interest === k ? "border-mint bg-accent" : "hover:bg-muted")}
              >
                {INTEREST_LABEL[k]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="notes">Anotação de evolução (opcional)</Label>
          <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="Ex.: lembrou de 3 objetos e pediu para repetir." />
        </div>
        <Button size="lg" className="rounded-full" onClick={() => save.mutate()} disabled={save.isPending || !completion}>
          {save.isPending ? "Salvando…" : "Marcar como realizada"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
