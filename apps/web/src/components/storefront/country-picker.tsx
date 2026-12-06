"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { Flag } from "./flag";

/** Choix du pays avec drapeaux (un <select> natif ne sait pas afficher d'image). */
export function CountryPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = PAY_COUNTRIES.find((c) => c.code === value) ?? PAY_COUNTRIES[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    // Le pays choisi visible dès l'ouverture.
    root.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function move(e: React.KeyboardEvent<HTMLUListElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(e.currentTarget.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  }

  return (
    <div ref={root} className="relative flex flex-col gap-1.5">
      <span className="text-sm font-medium" id={`${listId}-label`}>
        Pays
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${listId}-label`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 items-center gap-2.5 rounded-field border border-line-strong bg-white px-3 text-left text-base hover:border-[#c9c9cd] focus:border-brand focus:outline-none"
      >
        <Flag code={current.code} />
        <span className="flex-1 truncate">{current.name}</span>
        <ChevronDown aria-hidden className={cn("size-4 text-ink-muted transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-labelledby={`${listId}-label`}
          onKeyDown={move}
          className="absolute top-full right-0 left-0 z-20 mt-1 max-h-[280px] overflow-y-auto rounded-card border border-line-strong bg-white p-1 motion-safe:animate-fade-in"
        >
          {PAY_COUNTRIES.map((c) => {
            const active = c.code === value;
            return (
              <li
                key={c.code}
                role="option"
                aria-selected={active}
                tabIndex={-1}
                onClick={() => {
                  onChange(c.code);
                  setOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onChange(c.code);
                    setOpen(false);
                  }
                }}
                className={cn(
                  "flex h-11 cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 text-[15px] outline-none hover:bg-subtle focus:bg-subtle",
                  active && "font-semibold",
                )}
              >
                <Flag code={c.code} />
                <span className="flex-1">{c.name}</span>
                <span className="text-[13px] text-ink-muted tabular-nums">+{c.dial}</span>
                {active ? <Check aria-hidden className="size-4 text-brand" strokeWidth={2.6} /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
