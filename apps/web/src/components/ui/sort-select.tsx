"use client";

import { ArrowUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { LoadingDots } from "./button";

export type SortOption = { value: string; label: string; href: string };

/** Ordre d'une liste. Le menu est celui du téléphone ou du navigateur ; le choix reste dans l'adresse de la page. */
export function SortSelect({ value, options, className }: { value: string; options: SortOption[]; className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState(value);
  // Le nouvel ordre s'affiche tout de suite, la liste suit.
  const shown = pending ? picked : value;

  return (
    <label
      className={cn(
        "pressable relative flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 text-sm sm:gap-2 sm:px-3.5 font-semibold text-ink-soft hover:bg-line hover:text-ink has-focus-visible:border-brand has-focus-visible:ring-4 has-focus-visible:ring-brand/14",
        className,
      )}
    >
      {pending ? <LoadingDots className="text-brand" /> : <ArrowUpDown aria-hidden className="size-4 text-ink-muted" strokeWidth={2.1} />}
      <span aria-hidden>{options.find((o) => o.value === shown)?.label}</span>
      <select
        aria-label="Trier par"
        value={shown}
        onChange={(e) => {
          const next = options.find((o) => o.value === e.target.value);
          if (!next) return;
          setPicked(next.value);
          startTransition(() => router.push(next.href, { scroll: false }));
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
