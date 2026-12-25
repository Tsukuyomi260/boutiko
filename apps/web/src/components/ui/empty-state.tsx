import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  /** Titre de la page entière (page introuvable, panne) : `h1`. */
  titleAs?: "strong" | "h1" | "h2";
  children?: ReactNode;
  /** Bouton pour avancer (ajouter, partager…). */
  action?: ReactNode;
  /** Déjà dans une carte : sans cadre. */
  bare?: boolean;
  className?: string;
};

/** Rien à afficher : on dit pourquoi, et quoi faire ensuite. */
export function EmptyState({ icon: Icon, title, titleAs: Title = "strong", children, action, bare, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1.5 px-6 text-center",
        bare ? "py-8" : "rounded-card border border-line-strong bg-white py-12 lg:rounded-panel lg:py-16",
        className,
      )}
    >
      <span className="mb-2 flex size-14 items-center justify-center rounded-[19px] bg-tint text-brand">
        <Icon aria-hidden className="size-6" strokeWidth={1.8} />
      </span>
      <Title className="text-[17px] leading-snug font-semibold tracking-[-0.02em]">{title}</Title>
      {children ? <div className="max-w-[380px] text-[14.5px] text-balance text-ink-muted">{children}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** Carte vide pendant le chargement. */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("rounded-card border border-line-strong bg-white lg:rounded-[26px]", className)} />
  );
}
