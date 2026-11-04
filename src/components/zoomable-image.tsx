import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

/** Imagem em proporção original (sem corte); toque/clique amplia em tela cheia. */
export function ZoomableImage({ src, alt, caption, className = "", imgClassName = "", lazy = true }: {
  src: string; alt: string; caption?: string; className?: string; imgClassName?: string; lazy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Ampliar imagem: ${alt}`}
        className={`group relative block w-full overflow-hidden rounded-2xl bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}>
        <img src={src} alt={alt} loading={lazy ? "lazy" : undefined} className={`mx-auto h-auto max-w-full object-contain ${imgClassName || "w-full"}`} />
        <span className="no-print absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-xs font-bold shadow print:hidden">
          <ZoomIn className="h-4 w-4" /> Ampliar
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[95vh] max-w-[95vw] overflow-auto p-3 sm:max-w-5xl">
          <DialogTitle className="sr-only">Imagem ampliada</DialogTitle>
          <DialogDescription className="sr-only">{alt}</DialogDescription>
          <img src={src} alt={alt} className="mx-auto h-auto max-h-[85vh] w-auto max-w-full rounded-xl object-contain" />
          {caption && <p className="text-center text-sm text-muted-foreground">{caption}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
