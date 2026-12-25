import { FileText, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { fileKind } from "@/lib/products";

/** Icône sur une teinte claire de la couleur de la boutique. */
export function StoreTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-[var(--store-tint)] text-[var(--store)]", className)}>
      <Icon aria-hidden className="size-[21px]" strokeWidth={1.9} />
    </span>
  );
}

/** Format d'un fichier (« PDF », « ZIP »), écrit sur la même teinte. */
export function FileTile({ name, mime }: { name: string; mime: string | null }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-[var(--store-tint)] text-[13px] font-bold tracking-[-0.02em] text-[var(--store)]">
      {fileKind(name, mime) ?? <FileText aria-hidden className="size-[22px]" strokeWidth={1.9} />}
    </span>
  );
}

/** Numéro d'une étape ou d'une leçon. */
export function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--store-tint)] text-sm font-bold text-ink">
      {n}
    </span>
  );
}

/** Liste dont la suite se déplie : le bas de la page ne doit pas être repoussé trop loin. */
export function Rows({ rows, more, visible = 6, className }: { rows: ReactNode[]; more: (n: number) => string; visible?: number; className?: string }) {
  // Un seul élément en trop : autant l'afficher.
  const cut = rows.length > visible + 1 ? visible : rows.length;
  const rest = rows.slice(cut);
  const list = cn("flex flex-col gap-3", className);
  return (
    <>
      <ul className={list}>{rows.slice(0, cut)}</ul>
      {rest.length > 0 ? (
        <details className="group mt-4">
          <summary className="pressable flex h-11 cursor-pointer list-none items-center justify-center rounded-full bg-[var(--store-tint)] px-5 text-sm font-semibold text-ink group-open:hidden [&::-webkit-details-marker]:hidden">
            {more(rest.length)}
          </summary>
          <ul className={list}>{rest}</ul>
        </details>
      ) : null}
    </>
  );
}
