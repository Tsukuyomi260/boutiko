"use client";

import { useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { BuyButton } from "@/components/storefront/buy-button";
import { LoadingDots } from "@/components/ui/button";
import { BUY_BUTTON_STYLES, type BuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { saveBuyButtonStyle } from "./actions";

/** Choix de l'animation du bouton « Acheter », avec un aperçu vivant de chaque style. */
export function BuyButtonPicker({ initial, color }: { initial: BuyButtonStyle; color: string }) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState<BuyButtonStyle | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(style: BuyButtonStyle) {
    if (style === value || saving) return;
    const previous = value;
    setValue(style);
    setSaving(style);
    setError(null);
    const res = await saveBuyButtonStyle(style);
    setSaving(null);
    if (!res.ok) {
      setValue(previous);
      setError(res.error);
    }
  }

  return (
    <section aria-labelledby="buy-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="buy-title" className="text-base font-bold">
          Bouton d&apos;achat
        </h2>
        <p className="text-sm text-ink-muted">Choisissez son animation. Touchez un aperçu pour voir l&apos;effet au clic.</p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Animation du bouton d'achat" style={{ "--store": color } as CSSProperties}>
        {BUY_BUTTON_STYLES.map((s) => {
          const active = value === s.value;
          return (
            <div
              key={s.value}
              role="radio"
              aria-checked={active}
              tabIndex={0}
              onClick={() => void choose(s.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void choose(s.value);
                }
              }}
              className={cn(
                "flex cursor-pointer flex-col gap-3 rounded-card border bg-white p-3 transition-colors",
                active ? "border-2 border-brand p-[11px]" : "border-line-strong hover:border-[#c9c9cd]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{s.label}</span>
                  <span className="text-xs text-ink-muted">{s.description}</span>
                </div>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border",
                    active ? "border-brand bg-brand text-white" : "border-line-strong",
                  )}
                >
                  {saving === s.value ? <LoadingDots className="scale-50" /> : active ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : null}
                </span>
              </div>
              {/* Aperçu : vrai bouton, aux couleurs de la boutique. */}
              <div className="rounded-[12px] bg-sidebar px-4 py-5" onClick={(e) => e.stopPropagation()}>
                <BuyButton type="button" anim={s.value} className="h-12 text-[15px]" onClick={() => void choose(s.value)}>
                  Acheter maintenant
                </BuyButton>
              </div>
            </div>
          );
        })}
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </section>
  );
}
