import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { favoritesQuery } from "./content";

export function useFavorites(childId: string | undefined) {
  const qc = useQueryClient();
  const q = useQuery(favoritesQuery(childId));
  const toggle = useMutation({
    mutationFn: async (activityId: string) => {
      if (!childId) throw new Error("Selecione um perfil infantil.");
      if (q.data?.has(activityId)) {
        const { error } = await supabase.from("favorites").delete().eq("child_id", childId).eq("activity_id", activityId);
        if (error) throw error;
        return false;
      }
      const { error } = await supabase.from("favorites").insert({ child_id: childId, activity_id: activityId });
      if (error) throw error;
      return true;
    },
    onSuccess: (added) => {
      toast.success(added ? "Adicionada aos favoritos" : "Removida dos favoritos");
      qc.invalidateQueries({ queryKey: ["favorites", childId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar favorito"),
  });
  return { favorites: q.data ?? new Set<string>(), toggle, query: q };
}
