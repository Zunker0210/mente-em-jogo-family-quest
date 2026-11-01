import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const MEDIA_BUCKET = "activity-media";
export const SIGNED_URL_SECONDS = 600;

export type MediaItem = { id: string; storage_path: string | null; alt_text: string; step_index: number | null; sort_order: number; url?: string | undefined };

/** Image for a given step (0-based). Step images beyond the current number of steps are treated as general. */
export function mediaForStep<T extends Pick<MediaItem, "step_index">>(items: T[], step: number, totalSteps: number): T | undefined {
  if (step < 0 || step >= totalSteps) return undefined;
  return items.find((m) => m.step_index === step);
}
export function generalMedia<T extends Pick<MediaItem, "step_index">>(items: T[], totalSteps: number): T[] {
  return items.filter((m) => m.step_index === null || m.step_index >= totalSteps);
}

/** Lists media rows (RLS: only for visible activities) and creates short-lived signed URLs (storage RLS re-checks access). */
export function useActivityMedia(activityId?: string) {
  return useQuery({
    queryKey: ["activity-media", activityId],
    enabled: !!activityId,
    staleTime: (SIGNED_URL_SECONDS - 60) * 1000,
    queryFn: async (): Promise<MediaItem[]> => {
      const { data } = await supabase
        .from("activity_media")
        .select("id, storage_path, alt_text, step_index, sort_order")
        .eq("activity_id", activityId!)
        .eq("media_type", "image")
        .order("sort_order");
      const rows = (data ?? []).filter((r) => r.storage_path);
      if (!rows.length) return [];
      const { data: signed } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(rows.map((r) => r.storage_path!), SIGNED_URL_SECONDS);
      const byPath = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
      return rows.map((r) => ({ ...r, url: byPath.get(r.storage_path!) ?? undefined })).filter((r) => r.url);
    },
  });
}
