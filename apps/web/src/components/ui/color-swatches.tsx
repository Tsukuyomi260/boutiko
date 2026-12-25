"use client";

import { Check, Palette } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isHex } from "@/lib/theme";

const round = "pressable relative flex size-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:ring-4 has-focus-visible:ring-brand/25";

type ColorSwatchesProps = {
  /** Nom du groupe, lu par les lecteurs d'écran. */
  label: string;
  /** Couleurs proposées (codes en majuscules). */
  options: readonly { value: string; name: string }[];
  /** null : aucune de ces couleurs (ex. « Comme la boutique »). */
  value: string | null;
  onChange: (hex: string) => void;
  /** La couleur du vendeur est-elle utilisable ? */
  accept: (hex: string) => boolean;
  /** Message affiché quand elle ne l'est pas. */
  refusal: string;
  hint?: ReactNode;
  /** Couleurs claires : contour et coche foncés. */
  light?: boolean;
  /** Titre du choix ; ajoute à sa droite la saisie du code (« #0D6A6A »), pour une marque qui a déjà ses couleurs. */
  heading?: ReactNode;
  /** Autre choix du groupe, placé avant les couleurs. Il reçoit le `name` commun des boutons radio. */
  before?: (name: string) => ReactNode;
};

/** Choix d'une couleur : des pastilles, plus celle du vendeur. Une couleur illisible est refusée. */
export function ColorSwatches({ label, options, value, onChange, accept, refusal, hint, light, heading, before }: ColorSwatchesProps) {
  const name = useId();
  const own = value !== null && !options.some((o) => o.value === value);
  const [refused, setRefused] = useState(false);
  /** Code en cours de frappe ; sinon le champ suit la couleur choisie. */
  const [draft, setDraft] = useState<string | null>(null);

  function pick(hex: string) {
    setRefused(false);
    setDraft(null);
    onChange(hex);
  }
  function pickOwn(raw: string) {
    const hex = raw.toUpperCase();
    if (accept(hex)) return pick(hex);
    setRefused(true);
  }

  const mark = <Check aria-hidden className={cn("size-[18px]", light ? "text-ink" : "text-white")} strokeWidth={2.8} />;
  const ring = (active: boolean) => (light ? cn("border", active ? "border-ink ring-1 ring-ink" : "border-field") : active && "ring-2 ring-ink ring-offset-[3px]");

  return (
    <div className="flex flex-col gap-3">
      {heading ? (
        <div className="mb-1 flex items-start justify-between gap-3">
          {heading}
          <input
            aria-label={`${label} : code`}
            value={draft ?? value ?? ""}
            onChange={(e) => {
              const text = e.target.value.trim();
              setDraft(text);
              setRefused(false);
              if (isHex(text)) pickOwn(text);
            }}
            onBlur={() => setDraft(null)}
            maxLength={7}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="h-11 w-[108px] shrink-0 rounded-full border-[1.5px] border-field bg-white px-2 text-center text-[15px] font-medium uppercase outline-none focus:border-brand focus:ring-4 focus:ring-brand/14 focus-visible:outline-none"
          />
        </div>
      ) : null}
      <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2.5">
        {before?.(name)}
        {options.map((o) => {
          const active = o.value === value;
          return (
            <label key={o.value} title={o.name} className={cn(round, ring(active))} style={{ background: o.value }}>
              <input type="radio" name={name} checked={active} onChange={() => pick(o.value)} aria-label={o.name} className="sr-only" />
              {active ? mark : null}
            </label>
          );
        })}
        <label
          title="Autre couleur"
          className={cn(round, own ? ring(true) : "border border-dashed border-ink-muted/60 bg-white text-ink-soft hover:border-brand hover:text-brand")}
          style={own ? { background: value } : undefined}
        >
          <span className="sr-only">Autre couleur</span>
          {own ? mark : <Palette aria-hidden className="size-[19px]" strokeWidth={1.9} />}
          <input type="color" value={value ?? "#FFFFFF"} onChange={(e) => pickOwn(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
      </div>
      {refused ? (
        <p role="alert" className="text-[13.5px] font-medium text-danger">
          {refusal}
        </p>
      ) : hint ? (
        <p className="text-[13.5px] text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}
