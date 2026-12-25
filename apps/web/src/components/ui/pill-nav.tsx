"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { LinkPending } from "./link-pending";

export type PillItem = { href: string; label: string; active: boolean; /** Nombre d'éléments derrière ce filtre. */ count?: number };

/**
 * Filtres d'une liste, sous forme de liens : le choix reste dans l'adresse de la page.
 * Le filtre touché s'allume tout de suite, la liste suit.
 * Sur téléphone la rangée défile, et le filtre actif est toujours visible.
 */
export function PillNav({ items, ariaLabel, className }: { items: PillItem[]; ariaLabel: string; className?: string }) {
  const nav = useRef<HTMLElement>(null);
  const activeHref = items.find((i) => i.active)?.href;

  useEffect(() => {
    const el = nav.current;
    const pill = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && pill) el.scrollLeft = pill.offsetLeft - (el.clientWidth - pill.offsetWidth) / 2;
  }, [activeHref]);

  return (
    <nav
      ref={nav}
      aria-label={ariaLabel}
      className={cn("group/pills relative -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0", className)}
    >
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "pressable flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold",
            i.active
              ? "border-dark bg-dark text-white group-has-data-pending/pills:border-line-strong group-has-data-pending/pills:bg-white group-has-data-pending/pills:text-ink-soft"
              : "border-line-strong bg-white text-ink-soft hover:bg-line hover:text-ink has-data-pending:border-dark has-data-pending:bg-dark has-data-pending:text-white",
          )}
        >
          {i.label}
          {i.count !== undefined ? <span className="text-[13px] opacity-80">{formatNumber(i.count)}</span> : null}
          {i.active ? null : <LinkPending />}
        </Link>
      ))}
    </nav>
  );
}
