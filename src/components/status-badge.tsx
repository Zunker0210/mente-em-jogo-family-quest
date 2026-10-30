import { cn } from "@/lib/utils";

export const STATUS_LABEL = { draft: "Rascunho", review: "Em revisão", published: "Publicado", archived: "Arquivado" } as const;
export type ContentStatus = keyof typeof STATUS_LABEL;

const CLS: Record<ContentStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  review: "bg-sun/40",
  published: "bg-mint text-mint-foreground",
  archived: "bg-coral/20",
};

export function StatusBadge({ status }: { status: ContentStatus }) {
  return <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-bold", CLS[status])}>{STATUS_LABEL[status]}</span>;
}
