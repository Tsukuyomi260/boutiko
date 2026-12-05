import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTrend } from "@/lib/format";

type StatCardProps = {
  label: string;
  value: string;
  icon?: ReactNode;
  /** Évolution en ratio (0.18 = +18 %). */
  trend?: number;
  /** Lien ou action affiché à la place de la tendance. */
  action?: ReactNode;
  className?: string;
};

/** Carte de statistique plate (fond gris), comme dans la référence dashboard. */
export function StatCard({ label, value, icon, trend, action, className }: StatCardProps) {
  return (
    <div className={cn("flex items-center gap-3 rounded-card bg-subtle p-4", className)}>
      {icon ? (
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-brand [&_svg]:size-[18px]"
        >
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] text-ink-soft">{label}</span>
        <span className="flex flex-wrap items-baseline gap-x-2">
          <strong className="text-xl font-bold tabular-nums tracking-[-0.01em]">{value}</strong>
          {action ?? (trend !== undefined ? <Trend value={trend} /> : null)}
        </span>
      </div>
    </div>
  );
}

export function Trend({ value, className }: { value: number; className?: string }) {
  const positive = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold",
        positive ? "text-brand-2" : "text-danger",
        className,
      )}
    >
      {positive ? <span aria-hidden className="size-1.5 rounded-full bg-accent" /> : null}
      {formatTrend(value)}
    </span>
  );
}
