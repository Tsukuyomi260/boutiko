"use client";

import { Search, X } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { LoadingDots } from "./button";

type SearchFieldProps = {
  /** Page qui reçoit la recherche (`?q=…`). */
  action: string;
  value: string;
  placeholder: string;
  label: string;
  /** Filtres à garder pendant la recherche. */
  keep?: Record<string, string>;
  /** Même page, sans la recherche. */
  clearHref: string;
  className?: string;
};

/** Recherche dans une liste. Marche aussi avant que le JavaScript soit chargé. */
export function SearchField({ action, value, placeholder, label, keep = {}, clearHref, className }: SearchFieldProps) {
  return (
    <Form
      action={action}
      role="search"
      className={cn(
        "flex h-12 items-center gap-2.5 rounded-full border border-field bg-white pr-1.5 pl-4 transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/14",
        className,
      )}
    >
      {Object.entries(keep).map(([name, v]) => (
        <input key={name} type="hidden" name={name} value={v} />
      ))}
      <Search aria-hidden className="size-[19px] shrink-0 text-ink-muted" strokeWidth={2} />
      <input
        // Recherche effacée ou changée ailleurs : le champ suit l'adresse de la page.
        key={value}
        type="search"
        name="q"
        defaultValue={value}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none lg:text-[15px] [&::-webkit-search-cancel-button]:hidden"
      />
      <Trailing clearHref={value ? clearHref : null} />
    </Form>
  );
}

/** Points d'attente pendant la recherche, sinon la croix pour l'effacer. */
function Trailing({ clearHref }: { clearHref: string | null }) {
  const { pending } = useFormStatus();
  if (pending) return <LoadingDots className="pr-3 text-brand" />;
  return clearHref ? (
    <Link href={clearHref} aria-label="Effacer la recherche" className="pressable flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-line hover:text-ink">
      <X aria-hidden className="size-[18px]" strokeWidth={2.2} />
    </Link>
  ) : null;
}
