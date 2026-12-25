"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  defaultValue: T;
  onChange?: (value: T) => void;
  ariaLabel: string;
  className?: string;
};

/** Sélecteur de période (7 jours / 30 jours…) : le choix actif en foncé, dans une piste arrondie. */
export function Segmented<T extends string>({ options, defaultValue, onChange, ariaLabel, className }: SegmentedProps<T>) {
  const [value, setValue] = useState(defaultValue);

  return (
    <div role="group" aria-label={ariaLabel} className={cn("inline-flex gap-0.5 rounded-full bg-subtle p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setValue(o.value);
              onChange?.(o.value);
            }}
            className={cn(
              "pressable h-[38px] rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap",
              active ? "bg-dark text-white" : "text-ink-soft hover:bg-white hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
