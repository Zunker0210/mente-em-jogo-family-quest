export type VideoRef = { provider: "youtube" | "vimeo"; id: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^[0-9]{6,12}$/;

/** Strictly parses a YouTube/Vimeo URL. Anything else (other hosts, scripts, HTML) returns null. */
export function parseVideoUrl(raw: string): VideoRef | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  let id: string | undefined;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = u.searchParams.get("v") ?? undefined;
    else if (["embed", "shorts", "live", "v"].includes(parts[0] ?? "")) id = parts[1];
    if (id && YT_ID.test(id)) return { provider: "youtube", id };
    return null;
  } else if (host === "vimeo.com") id = parts.find((p) => VIMEO_ID.test(p));
  else if (host === "player.vimeo.com" && parts[0] === "video") id = parts[1];
  else return null;
  if (!id) return null;
  if (host === "youtu.be") return YT_ID.test(id) ? { provider: "youtube", id } : null;
  return VIMEO_ID.test(id) ? { provider: "vimeo", id } : null;
}

/** Builds the embed URL from validated parts only (no autoplay). */
export function embedUrl(v: VideoRef): string | null {
  if (v.provider === "youtube" && YT_ID.test(v.id)) return `https://www.youtube-nocookie.com/embed/${v.id}?rel=0`;
  if (v.provider === "vimeo" && VIMEO_ID.test(v.id)) return `https://player.vimeo.com/video/${v.id}?dnt=1`;
  return null;
}
