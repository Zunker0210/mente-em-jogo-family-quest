import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { VideoRef } from "@/lib/video";

export const MEDIA_BUCKET = "activity-media";
export const SIGNED_URL_SECONDS = 600;

export type MediaItem = {
  id: string; media_type: string; storage_path: string | null; alt_text: string; caption: string;
  is_cover: boolean; step_index: number | null; sort_order: number;
  video_provider: string | null; video_id: string | null; url?: string | undefined;
};

/** Image for a given step (0-based). Step images beyond the current number of steps are treated as general. */
export function mediaForStep<T extends Pick<MediaItem, "step_index">>(items: T[], step: number, totalSteps: number): T | undefined {
  if (step < 0 || step >= totalSteps) return undefined;
  return items.find((m) => m.step_index === step);
}
export function generalMedia<T extends Pick<MediaItem, "step_index">>(items: T[], totalSteps: number): T[] {
  return items.filter((m) => m.step_index === null || m.step_index >= totalSteps);
}
export function coverOf<T extends Pick<MediaItem, "is_cover">>(items: T[]): T | undefined {
  return items.find((m) => m.is_cover);
}
export function videoRef(m: Pick<MediaItem, "video_provider" | "video_id">): VideoRef | null {
  if ((m.video_provider === "youtube" || m.video_provider === "vimeo") && m.video_id) return { provider: m.video_provider, id: m.video_id };
  return null;
}

/**
 * Lists media rows (RLS: only for visible activities); images get short-lived signed URLs (storage RLS re-checks access).
 * An image whose link failed stays in the list without `url`: the admin must see and reorder it; family screens skip it.
 */
export function useActivityMedia(activityId?: string) {
  return useQuery({
    queryKey: ["activity-media", activityId],
    enabled: !!activityId,
    staleTime: (SIGNED_URL_SECONDS - 60) * 1000,
    queryFn: async (): Promise<{ images: MediaItem[]; videos: MediaItem[] }> => {
      const { data, error } = await supabase
        .from("activity_media")
        .select("id, media_type, storage_path, alt_text, caption, is_cover, step_index, sort_order, video_provider, video_id")
        .eq("activity_id", activityId!)
        .order("sort_order");
      if (error) throw error;
      const rows = data ?? [];
      const videos = rows.filter((r) => r.media_type === "video" && videoRef(r));
      const imgs = rows.filter((r) => r.media_type === "image" && r.storage_path);
      if (!imgs.length) return { images: [], videos };
      const { data: signed } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(imgs.map((r) => r.storage_path!), SIGNED_URL_SECONDS);
      const byPath = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
      const images = imgs.map((r) => ({ ...r, url: byPath.get(r.storage_path!) ?? undefined }));
      return { images, videos };
    },
  });
}
