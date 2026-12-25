"use client";

import { X } from "lucide-react";
import { useId, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { iconButtonClasses } from "./button";

type SheetProps = {
  /** Ouvrir : `ref.current?.showModal()`. Fermer : `ref.current?.close()`. */
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
};

/** Phrase d'explication, alignée sur le titre de la fenêtre. */
export function SheetText({ children }: { children: ReactNode }) {
  return <p className="px-1.5 text-[15px] text-pretty text-ink-soft sm:px-0">{children}</p>;
}

/** Fenêtre par-dessus la page : panneau qui monte du bas sur téléphone, centrée sur ordinateur. */
export function Sheet({ ref, title, description, children, onClose, className }: SheetProps) {
  const titleId = useId();

  // Next garde la page quittée en mémoire : sans ça, la fenêtre resterait par-dessus la suivante.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, [ref]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Toucher à côté ferme la fenêtre.
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className={cn(
        "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-panel bg-white p-0 text-ink backdrop:bg-dark/50 open:flex open:motion-safe:animate-sheet-up",
        "sm:inset-0 sm:m-auto sm:h-fit sm:max-w-[500px] sm:rounded-panel",
        className,
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 pt-4 pr-4 pb-3 pl-[22px] sm:px-6 sm:pt-6 sm:pb-4">
        <div className="flex min-h-11 min-w-0 flex-col justify-center">
          <h2 id={titleId} className="text-xl leading-tight font-semibold tracking-[-0.03em]">
            {title}
          </h2>
          {description ? <p className="line-clamp-2 text-[14.5px] text-ink-muted">{description}</p> : null}
        </div>
        <button type="button" aria-label="Fermer" onClick={() => ref.current?.close()} className={iconButtonClasses("size-11")}>
          <X aria-hidden strokeWidth={2} />
        </button>
      </div>
      {/* Seul le contenu défile : le titre et « Fermer » restent à portée. */}
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(18px,env(safe-area-inset-bottom))] sm:gap-5 sm:px-6 sm:pb-6">{children}</div>
    </dialog>
  );
}
