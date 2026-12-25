import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Résultat calculé pendant la saisie (prix, gain…) : une phrase forte, un détail. Annoncé quand il change. */
export function HintCard({ icon: Icon, title, warning, children }: { icon: LucideIcon; title: ReactNode; warning?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex items-center gap-3.5 rounded-[20px] px-4 py-3.5", warning ? "bg-warning-bg" : "bg-tint")}>
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[15px]", warning ? "bg-white text-warning" : "bg-brand text-white")}>
        <Icon aria-hidden className="size-[21px]" strokeWidth={1.9} />
      </span>
      <p aria-live="polite" className="flex min-w-0 flex-col">
        <strong className="text-[17px] leading-snug font-semibold tracking-[-0.02em] text-balance">{title}</strong>
        <span className="text-sm text-pretty text-ink-soft">{children}</span>
      </p>
    </div>
  );
}
