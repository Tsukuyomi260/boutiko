"use client";

import { ColorSwatches } from "@/components/ui/color-swatches";
import { cn } from "@/lib/cn";
import { backgroundOk, BG_PRESETS } from "@/lib/theme";

type PageBgPickerProps = { value: string | null; storeBg: string; onChange: (v: string | null) => void };

/** Fond de la page du produit et de son paiement : comme la boutique, une couleur proposée ou la sienne. */
export function PageBgPicker({ value, storeBg, onChange }: PageBgPickerProps) {
  const same = value === null;
  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-semibold">Fond de la page</span>
      <ColorSwatches
        label="Fond de la page"
        options={BG_PRESETS}
        value={value}
        onChange={onChange}
        accept={backgroundOk}
        refusal="Trop foncé&nbsp;: choisissez une couleur claire, le texte doit rester lisible."
        hint="Pour la page du produit et son paiement."
        light
        before={(name) => (
          <label
            className={cn(
              "pressable flex h-11 cursor-pointer items-center gap-2 rounded-full border pr-4 pl-2.5 text-sm font-semibold has-focus-visible:ring-4 has-focus-visible:ring-brand/25",
              same ? "border-dark bg-dark text-white" : "border-field bg-white hover:bg-line",
            )}
          >
            <input type="radio" name={name} checked={same} onChange={() => onChange(null)} className="sr-only" />
            <span aria-hidden className="size-6 rounded-full border border-line-strong" style={{ background: storeBg }} />
            Comme la boutique
          </label>
        )}
      />
    </div>
  );
}
