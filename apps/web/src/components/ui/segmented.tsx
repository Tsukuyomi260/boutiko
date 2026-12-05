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

/** Sélecteur de période (7 j / 30 j…) : un choix actif en noir, les autres discrets. */
export function Segmented<T extends string>({ options, defaultValue, onChange, ariaLabel, className }: SegmentedProps<T>) {
  const [value, setValue] = useState(defaultValue);

  return (
    <div role="group" aria-label={ariaLabel} className={cn("flex flex-wrap gap-1", className)}>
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
              "h-9 rounded-[8px] px-3 text-[13px] transition-colors",
              active ? "bg-ink font-semibold text-white" : "font-medium text-ink-muted hover:bg-subtle hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
