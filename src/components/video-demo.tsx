import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { embedUrl, type VideoRef } from "@/lib/video";

/** Loads the external player only after the parent clicks. No autoplay. */
export function VideoDemo({ video, title }: { video: VideoRef; title: string }) {
  const [open, setOpen] = useState(false);
  const src = embedUrl(video);
  if (!src) return null;
  if (!open)
    return (
      <Button variant="outline" className="rounded-full print:hidden" onClick={() => setOpen(true)}>
        <PlayCircle className="h-5 w-5" /> Assistir demonstração{title ? `: ${title}` : ""}
      </Button>
    );
  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl border print:hidden">
      <iframe src={src} title={title || "Demonstração da atividade"} className="h-full w-full" loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
    </div>
  );
}
