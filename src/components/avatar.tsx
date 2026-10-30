import { Bird, Cat, Dog, Fish, Rabbit, Squirrel, Turtle, Snail } from "lucide-react";
import { cn } from "@/lib/utils";

export const AVATARS = {
  raposa: { icon: Squirrel, label: "Esquilo", cls: "bg-coral text-coral-foreground" },
  gato: { icon: Cat, label: "Gato", cls: "bg-primary text-primary-foreground" },
  cachorro: { icon: Dog, label: "Cachorro", cls: "bg-sun text-sun-foreground" },
  passaro: { icon: Bird, label: "Passarinho", cls: "bg-mint text-mint-foreground" },
  peixe: { icon: Fish, label: "Peixe", cls: "bg-primary text-primary-foreground" },
  coelho: { icon: Rabbit, label: "Coelho", cls: "bg-coral text-coral-foreground" },
  tartaruga: { icon: Turtle, label: "Tartaruga", cls: "bg-mint text-mint-foreground" },
  caracol: { icon: Snail, label: "Caracol", cls: "bg-sun text-sun-foreground" },
} as const;
export type AvatarKey = keyof typeof AVATARS;

export function ChildAvatar({ avatarKey, size = "md" }: { avatarKey: string; size?: "sm" | "md" | "lg" }) {
  const a = AVATARS[(avatarKey as AvatarKey) in AVATARS ? (avatarKey as AvatarKey) : "raposa"];
  const Icon = a.icon;
  const s = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-16 w-16" : "h-11 w-11";
  const i = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-8 w-8" : "h-6 w-6";
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full", s, a.cls)} aria-label={a.label}>
      <Icon className={i} />
    </span>
  );
}
