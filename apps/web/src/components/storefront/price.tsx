import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { discountPercent } from "@/lib/products";

/** Prix payé en grand, prix de base barré et pastille de réduction. */
export function Price({
  base,
  promo,
  currency,
  size = "md",
  className,
}: {
  base: number;
  promo: number | null;
  currency: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const hasPromo = promo != null && promo < base;
  const paid = hasPromo ? promo : base;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span
        className={cn(
          "font-bold tabular-nums tracking-[-0.02em] text-ink",
          size === "lg" ? "text-[28px] leading-none" : size === "md" ? "text-lg leading-tight" : "text-[15px]",
        )}
      >
        {paid ? formatMoney(paid, currency) : "Gratuit"}
      </span>
      {hasPromo ? (
        <>
          <span className={cn("text-ink-muted tabular-nums line-through", size === "lg" ? "text-base" : "text-[13px]")}>
            {formatMoney(base, currency)}
          </span>
          <span
            className={cn(
              "rounded-full bg-accent font-bold text-accent-ink tabular-nums",
              size === "sm" ? "px-1.5 text-[11px] leading-[18px]" : "px-2 text-xs leading-[22px]",
            )}
          >
            −{discountPercent(base, promo)} %
          </span>
        </>
      ) : null}
    </span>
  );
}
