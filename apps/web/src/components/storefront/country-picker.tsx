"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { PAY_COUNTRIES, payCountry } from "@/lib/payment-networks";
import { Flag } from "./flag";

/** Choix du pays avec drapeaux (un <select> natif ne sait pas afficher d'image). */
export function CountryPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const current = payCountry(value);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    // Le pays choisi et la liste, visibles dès l'ouverture.
    root.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    root.current?.querySelector("ul")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function pick(code: string) {
    onChange(code);
    close();
  }

  function onListKey(e: React.KeyboardEvent<HTMLUListElement>) {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (to: number) => items[Math.max(0, Math.min(items.length - 1, to))]?.focus();
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Escape") close();
    else if (e.key === "Enter" || e.key === " ") items[i]?.click();
    else if (/^\p{L}$/u.test(e.key)) {
      // Une lettre : pays suivant qui commence par elle.
      const starts = (el: HTMLElement) => el.innerText.trim().toLowerCase().startsWith(e.key.toLowerCase());
      (items.slice(i + 1).find(starts) ?? items.find(starts))?.focus();
    } else return;
    e.preventDefault();
  }

  return (
    <div
      ref={root}
      // Sortie au clavier (touche Tab).
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      className="relative flex flex-col gap-2"
    >
      <span className="text-sm font-semibold" id={`${id}-label`}>
        Pays
      </span>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          setOpen(true);
        }}
        className={cn(
          "flex h-[54px] items-center gap-3 rounded-field border-[1.5px] bg-white px-[18px] text-left text-base transition-[border-color,box-shadow] duration-150 focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/14 focus-visible:outline-none",
          open ? "border-brand" : "border-field",
        )}
      >
        <Flag code={current.code} />
        <span id={`${id}-value`} className="flex-1 truncate">
          {current.name}
        </span>
        <ChevronDown aria-hidden className={cn("size-5 text-ink-muted transition-transform", open && "rotate-180")} strokeWidth={2} />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-labelledby={`${id}-label`}
          onKeyDown={onListKey}
          className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-[300px] scroll-my-4 overflow-y-auto overscroll-contain rounded-[20px] border border-field bg-white p-1.5 motion-safe:animate-fade-in"
        >
          {PAY_COUNTRIES.map((c) => {
            const active = c.code === current.code;
            return (
              <li
                key={c.code}
                role="option"
                aria-selected={active}
                tabIndex={-1}
                onClick={() => pick(c.code)}
                className={cn(
                  "flex h-12 cursor-pointer items-center gap-3 rounded-[14px] px-3 text-[15px] outline-none hover:bg-line focus-visible:bg-line",
                  active && "font-semibold",
                )}
              >
                <Flag code={c.code} />
                <span className="flex-1 truncate">{c.name}</span>
                {active ? <Check aria-hidden className="size-[18px] text-brand" strokeWidth={2.6} /> : null}
                <span className="w-10 text-right text-sm font-normal text-ink-muted">+{c.dial}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
