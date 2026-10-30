import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL, StatusBadge } from "@/components/status-badge";

export const Route = createFileRoute("/_authenticated/admin/atividades/")({
  component: Page,
});

function Page() {
  const [status, setStatus] = useState("todos");
  const [text, setText] = useState("");
  const q = useQuery({
    queryKey: ["admin-activities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("activities").select("id, title, status, position, weeks!inner(week_number, levels!inner(number))");
      if (error) throw error;
      return data.sort((a, b) => a.weeks.week_number - b.weeks.week_number || a.position - b.position);
    },
  });
  if (q.isLoading) return <Loading />;
  const list = (q.data ?? []).filter((a) => (status === "todos" || a.status === status) && a.title.toLowerCase().includes(text.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Buscar" value={text} onChange={(e) => setText(e.target.value)} className="bg-card" />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="bg-card sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button asChild className="rounded-full"><Link to="/admin/atividades/$id" params={{ id: "nova" }}><Plus className="h-4 w-4" /> Nova atividade</Link></Button>
      </div>
      <p className="text-sm text-muted-foreground">{list.length} atividades</p>
      <div className="overflow-hidden rounded-3xl border bg-card">
        <ul className="divide-y">
          {list.map((a) => (
            <li key={a.id}>
              <Link to="/admin/atividades/$id" params={{ id: a.id }} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                <span>
                  <span className="text-xs text-muted-foreground">N{a.weeks.levels.number} · S{a.weeks.week_number} · #{a.position}</span>
                  <span className="block font-semibold">{a.title}</span>
                </span>
                <StatusBadge status={a.status} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
