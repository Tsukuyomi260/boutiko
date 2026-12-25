"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export type DayValue = { day: string; value: number; label: string };

/** Revenus des 7 derniers jours. Aujourd'hui est en foncé ; toucher une barre donne son montant. */
export function WeekBars({ days, className }: { days: DayValue[]; className?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...days.map((d) => d.value), 1);
  const last = days.length - 1;
  const at = (i: number) => (i / last) * 100;

  return (
    <div className={cn("relative", className)}>
      {active != null ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-9 z-10 rounded-xl bg-dark px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white motion-safe:animate-fade-in"
          style={{ left: `${at(active)}%`, transform: `translateX(-${at(active)}%)` }}
        >
          {days[active].label}
        </span>
      ) : null}
      <ul aria-label="Revenus des 7 derniers jours" className="grid grid-cols-7">
        {days.map((d, i) => (
          <li key={`${d.day}-${i}`}>
            <button
              type="button"
              aria-label={`${d.day} : ${d.label}`}
              onClick={() => setActive(active === i ? null : i)}
              onBlur={() => setActive(null)}
              className="flex w-full flex-col items-center gap-1.5"
            >
              <span className="flex h-16 w-[22px] items-end">
                <span
                  className={cn("w-full rounded-t-[5px]", i === last || i === active ? "bg-brand" : "bg-bar")}
                  style={{ height: `${Math.max(4, Math.round((d.value / max) * 100))}%` }}
                />
              </span>
              <span className={cn("text-xs leading-[1.3]", i === last ? "font-bold text-ink" : "text-ink-muted")}>{d.day}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
