import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";

export function PlansGrid({ current }: { current?: "free" | "premium" }) {
  const { data: plans, isLoading } = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await supabase.from("plans").select("*").eq("active", true).order("max_children")).data ?? [],
  });
  if (isLoading) return <p className="text-muted-foreground">Carregando planos…</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {(plans ?? []).map((p) => {
        const premium = p.code === "premium";
        const features = Array.isArray(p.features_json) ? (p.features_json as string[]) : [];
        return (
          <div key={p.id} className={`rounded-3xl border p-6 ${premium ? "border-primary bg-sky" : "bg-card"}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-bold">{p.name}</h3>
              {current === p.code && <span className="rounded-full bg-mint px-3 py-1 text-xs font-bold text-mint-foreground">Seu plano</span>}
            </div>
            <p className="mt-1 text-lg font-semibold">
              {premium ? (p.monthly_price ? `R$ ${Number(p.monthly_price).toFixed(2)}/mês` : "Contratação em preparação") : "Grátis"}
            </p>
            <ul className="mt-4 space-y-2">
              {features.map((f) => (
                <li key={f} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-mint" />{f}</li>
              ))}
            </ul>
            {!current && (
              <Button asChild className="mt-6 w-full rounded-full" variant={premium ? "default" : "outline"}>
                <Link to="/auth" search={{ modo: "cadastro" }}>{premium ? "Começar e conhecer o Premium" : "Criar conta grátis"}</Link>
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
