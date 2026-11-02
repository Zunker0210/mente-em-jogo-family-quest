import { describe, expect, it } from "vitest";
import { embedUrl, parseVideoUrl } from "./video";
import { coverOf } from "./media";

describe("parseVideoUrl", () => {
  it("accepts YouTube formats", () => {
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ?t=3")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://youtube.com/shorts/dQw4w9WgXcQ")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
  });
  it("accepts Vimeo", () => {
    expect(parseVideoUrl("https://vimeo.com/76979871")).toEqual({ provider: "vimeo", id: "76979871" });
    expect(parseVideoUrl("https://player.vimeo.com/video/76979871")).toEqual({ provider: "vimeo", id: "76979871" });
  });
  it("rejects other hosts, scripts and bad ids", () => {
    expect(parseVideoUrl("javascript:alert(1)")).toBeNull();
    expect(parseVideoUrl("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("https://www.youtube.com/watch?v=<script>")).toBeNull();
    expect(parseVideoUrl('<iframe src="https://youtube.com/embed/dQw4w9WgXcQ">')).toBeNull();
    expect(parseVideoUrl("https://vimeo.com/abc")).toBeNull();
  });
  it("builds embed URLs without autoplay", () => {
    const yt = embedUrl({ provider: "youtube", id: "dQw4w9WgXcQ" })!;
    expect(yt.startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).toBe(true);
    expect(yt).not.toContain("autoplay");
    expect(embedUrl({ provider: "vimeo", id: "76979871" })).toBe("https://player.vimeo.com/video/76979871?dnt=1");
    expect(embedUrl({ provider: "youtube", id: "bad\"id" })).toBeNull();
  });
  it("finds the single cover", () => {
    expect(coverOf([{ is_cover: false }, { is_cover: true }])).toEqual({ is_cover: true });
    expect(coverOf([{ is_cover: false }])).toBeUndefined();
  });
});
