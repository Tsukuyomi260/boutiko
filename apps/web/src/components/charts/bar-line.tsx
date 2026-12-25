import { ChevronDown } from "lucide-react";
import { Children, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type BarLineProps = {
  /** Logo ou drapeau, à gauche. */
  icon?: ReactNode;
  label: ReactNode;
  value: ReactNode;
  /** Longueur de la barre, de 0 à 1. */
  ratio: number;
  /** Précision sous le nom. */
  note?: ReactNode;
  /** Phrase sous la barre. */
  hint?: ReactNode;
  className?: string;
};

/** Ligne d'une liste qu'on compare d'un coup d'œil : un nom, une valeur, et une barre. */
export function BarLine({ icon, label, value, ratio, note, hint, className }: BarLineProps) {
  const width = ratio > 0 ? Math.min(100, Math.max(3, Math.round(ratio * 100))) : 0;
  return (
    <li className={cn("flex items-center gap-[13px]", className)}>
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-col">
          <div className="flex justify-between gap-2.5 text-[14.5px] leading-[1.3]">
            <span className="truncate font-semibold">{label}</span>
            <span className="shrink-0 text-ink-muted tabular-nums">{value}</span>
          </div>
          {note ? <span className="truncate text-[13px] leading-[1.4] text-ink-muted">{note}</span> : null}
        </div>
        <div className="h-2 rounded-[4px] bg-line">
          <div className="h-2 rounded-r-[4px] bg-brand" style={{ width: `${width}%` }} />
        </div>
        {hint ? <p className="text-[13px] leading-[1.4] text-pretty text-ink-muted">{hint}</p> : null}
      </div>
    </li>
  );
}

const SHOWN = 5;

/** Liste de `BarLine`. Au-delà de quelques lignes, le reste se déplie. */
export function BarList({ children }: { children: ReactNode }) {
  const lines = Children.toArray(children);
  const cut = lines.length > SHOWN + 1 ? SHOWN : lines.length;
  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-col gap-5">{lines.slice(0, cut)}</ul>
      {cut < lines.length ? (
        <details className="group flex flex-col">
          <summary className="pressable flex h-11 cursor-pointer list-none items-center justify-center gap-1.5 rounded-full border border-line-strong text-sm font-semibold hover:bg-line [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Voir les {lines.length - cut} autres</span>
            <span className="hidden group-open:inline">Réduire</span>
            <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" strokeWidth={2.2} />
          </summary>
          <ul className="flex flex-col gap-5 pt-5">{lines.slice(cut)}</ul>
        </details>
      ) : null}
    </div>
  );
}

/** Carte de liste encore vide. */
export function EmptyLines({ children }: { children: ReactNode }) {
  return <p className="flex flex-1 items-center justify-center rounded-[20px] bg-canvas px-6 py-8 text-center text-sm text-pretty text-ink-muted">{children}</p>;
}
