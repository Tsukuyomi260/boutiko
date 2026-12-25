"use client";

import { useId, useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

const WORDS = ["Mauvais", "Décevant", "Correct", "Bien", "Excellent"];

/** Choix d'une note : cinq grandes étoiles, avec le mot qui dit ce qu'elles valent. 0 = pas encore choisie. */
export function RatingInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const name = useId();
  // À la souris, les étoiles se remplissent avant le clic.
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className="flex flex-col items-center gap-1.5">
      <legend className="sr-only">{label}</legend>
      <div className="flex" onPointerLeave={() => setHover(0)}>
        {WORDS.map((word, i) => {
          const n = i + 1;
          return (
            <label
              key={n}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(n)}
              className="pressable flex h-14 w-[54px] cursor-pointer items-center justify-center rounded-[18px] outline-offset-0 outline-brand has-[:focus-visible]:outline-2"
            >
              <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
              <Star
                // La clé change au choix : l'étoile touchée rebondit.
                key={value === n ? "on" : "off"}
                aria-hidden
                className={cn("size-10 transition-colors duration-150", n <= shown ? "fill-star text-star" : "fill-transparent text-ink-muted/55", value === n && "motion-safe:animate-pop")}
                strokeWidth={1.6}
              />
              <span className="sr-only">{`${n} sur 5, ${word}`}</span>
            </label>
          );
        })}
      </div>
      <span aria-hidden className={cn("h-6 text-[15px] font-semibold", shown ? "text-ink" : "font-medium text-ink-muted")}>
        {shown ? WORDS[shown - 1] : "Touchez une étoile"}
      </span>
    </fieldset>
  );
}
