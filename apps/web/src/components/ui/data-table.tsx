import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column = {
  label: string;
  /** Colonne de boutons : le titre n'est lu que par les lecteurs d'écran. */
  hideLabel?: boolean;
  right?: boolean;
  /** Ex. « hidden xl:table-cell » : colonne réservée aux grands écrans. */
  className?: string;
};

/** Tableau des grands écrans. L'écart entre colonnes se règle avec `[--cell:7px]`. Sur téléphone, on affiche une liste. */
export function DataTable({ columns, children, className }: { columns: Column[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto px-4 [--cell:10px]", className)}>
      <table className="w-full border-separate border-spacing-0 text-[14.5px]">
        <thead>
          <tr className="text-left text-[13px] text-ink-muted">
            {columns.map((c) => (
              <th key={c.label} scope="col" className={cn("border-b border-line px-(--cell) py-2 font-medium whitespace-nowrap first:pl-2.5 last:pr-2.5", c.right && "text-right", c.className)}>
                {c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function DataRow({ className, ...props }: ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "relative [&>*]:h-[68px] [&>*]:border-b [&>*]:border-line [&>*]:px-(--cell) [&>*]:py-2.5 [&>*:first-child]:pl-2.5 [&>*:last-child]:pr-2.5 last:[&>*]:border-0",
        className,
      )}
      {...props}
    />
  );
}

/** À poser sur le lien principal : toute la ligne devient cliquable. */
export const rowLink = "after:absolute after:inset-0 after:rounded-[14px] hover:after:bg-brand/4";
