import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTrend } from "@/lib/format";

type StatCardProps = {
  label: ReactNode;
  value: ReactNode;
  /** Évolution en ratio (0.18 = +18 %). */
  trend?: number | null;
  /** Précision discrète sous le chiffre. */
  note?: ReactNode;
  className?: string;
};

/** Un chiffre clé dans une carte blanche. */
export function StatCard({ label, value, trend, note, className }: StatCardProps) {
  return (
    <div className={cn("@container flex min-w-0 flex-col gap-1 rounded-card border border-line-strong bg-white px-[18px] py-4 lg:rounded-[26px] lg:px-6 lg:py-[22px]", className)}>
      <span className="flex min-h-[26px] items-center justify-between gap-2">
        <span className="truncate text-[13.5px] font-semibold text-ink-soft lg:text-[15px]">{label}</span>
        {trend != null ? <Trend value={trend} /> : null}
      </span>
      {/* La taille suit la largeur de la carte : un grand montant ne déborde pas. */}
      <strong className="text-[23px] leading-tight font-medium tracking-[-0.035em] lg:text-[clamp(24px,16cqw,34px)]">{value}</strong>
      {note ? <span className="text-[13px] text-ink-muted">{note}</span> : null}
    </div>
  );
}

/** Évolution : une flèche et un pourcentage. Le mot « hausse » ou « baisse » est lu par les lecteurs d'écran. */
export function Trend({ value, className }: { value: number; className?: string }) {
  const pct = Math.round(value * 100);
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  return (
    <span
      className={cn(
        "inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full pr-2.5 pl-[7px] text-[12.5px] leading-none font-bold whitespace-nowrap",
        pct > 0 ? "bg-success-bg text-success" : pct < 0 ? "bg-danger-bg text-danger" : "bg-subtle text-ink-soft",
        className,
      )}
    >
      <Icon aria-hidden className="size-[13px]" strokeWidth={2.6} />
      <span className="sr-only">{pct > 0 ? "en hausse de " : pct < 0 ? "en baisse de " : "stable, "}</span>
      {formatTrend(value).replace(/^[+−]/, "")}
    </span>
  );
}
