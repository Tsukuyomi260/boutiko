import { cn } from "@/lib/cn";

export type DayValue = { day: string; value: number; label: string };

type WeekBarsProps = {
  days: DayValue[];
  /** Fond sombre (carte de marque) : barres et textes adaptés. */
  onDark?: boolean;
  className?: string;
};

/**
 * Ventes des 7 derniers jours en barres vert vif.
 * Le dernier jour (aujourd'hui) est plein, les autres atténués.
 */
export function WeekBars({ days, onDark, className }: WeekBarsProps) {
  const max = Math.max(...days.map((d) => d.value), 1);
  const lastIndex = days.length - 1;

  return (
    <ul className={cn("grid h-[104px] grid-cols-7 items-end gap-2 lg:h-auto lg:min-h-[160px] lg:flex-1", className)} aria-label="Ventes des 7 derniers jours">
      {days.map((d, i) => {
        const height = Math.max(6, Math.round((d.value / max) * 100));
        const isToday = i === lastIndex;
        return (
          <li key={d.day} className="flex h-full flex-col items-center gap-1.5">
            <span className="sr-only">
              {d.day} : {d.label}
            </span>
            <span aria-hidden className="relative w-full flex-1">
              <span
                className={cn(
                  "absolute bottom-0 left-1/2 w-full max-w-7 -translate-x-1/2 rounded-[6px]",
                  isToday ? "bg-accent" : onDark ? "bg-accent/35" : "bg-accent/30",
                )}
                style={{ height: `${height}%` }}
              />
            </span>
            <span
              aria-hidden
              className={cn(
                "text-[11px] font-medium",
                onDark ? "text-[#cdedea]" : "text-ink-muted",
                isToday && (onDark ? "text-white" : "text-ink"),
              )}
            >
              {d.day}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
