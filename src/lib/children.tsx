import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Child = Tables<"children">;

export const childrenQuery = queryOptions({
  queryKey: ["children"],
  queryFn: async () => {
    const { data, error } = await supabase.from("children").select("*").order("created_at");
    if (error) throw error;
    return data;
  },
});

const KEY = "mej-selected-child";
const Ctx = createContext<{ selectedId: string | null; select: (id: string) => void }>({
  selectedId: null,
  select: () => {},
});

export function ChildProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    setSelectedId(localStorage.getItem(KEY));
  }, []);
  const select = (id: string) => {
    localStorage.setItem(KEY, id);
    setSelectedId(id);
  };
  return <Ctx.Provider value={{ selectedId, select }}>{children}</Ctx.Provider>;
}

export function useSelectedChild() {
  const { selectedId, select } = useContext(Ctx);
  const q = useQuery(childrenQuery);
  const list = q.data ?? [];
  const child = list.find((c) => c.id === selectedId) ?? list[0] ?? null;
  return { child, list, select, isLoading: q.isLoading, query: q };
}
