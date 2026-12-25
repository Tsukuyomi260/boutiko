import { Amount } from "@/components/ui/amount";
import { cn } from "@/lib/cn";
import { formatMoney, formatMoneyShort } from "@/lib/format";
import { discountPercent } from "@/lib/products";

type PriceProps = {
  base: number;
  promo: number | null;
  currency: string;
  size?: "sm" | "md" | "lg";
  /** « 4 500 F » au lieu de « 4 500 F CFA » : grilles étroites. */
  short?: boolean;
  /** Pastille « −40 % ». */
  discount?: boolean;
  className?: string;
};

/** « −40 % » */
export function DiscountPill({ base, promo, className }: { base: number; promo: number; className?: string }) {
  return (
    <span className={cn("inline-flex h-[26px] items-center rounded-full bg-accent px-2.5 text-[13px] font-bold whitespace-nowrap text-accent-ink", className)}>
      −{discountPercent(base, promo)} %
    </span>
  );
}

/** Prix payé en grand, prix de base barré et pastille de réduction. */
export function Price({ base, promo, currency, size = "md", short, discount = true, className }: PriceProps) {
  const hasPromo = promo != null && promo < base;
  const paid = hasPromo ? promo : base;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-1", size === "sm" && "gap-x-2", className)}>
      <span
        className={cn(
          "font-bold tracking-[-0.03em] text-ink",
          size === "lg" ? "text-[36px] leading-none tracking-[-0.045em] @max-xs:text-[27px]" : size === "md" ? "text-[25px] leading-tight" : "text-base",
        )}
      >
        {!paid ? "Gratuit" : size === "sm" ? (short ? formatMoneyShort : formatMoney)(paid, currency) : <Amount value={paid} currency={currency} short={short} />}
      </span>
      {hasPromo ? (
        <>
          <span className={cn("text-ink-muted line-through", size === "lg" ? "text-[17px] @max-xs:text-sm" : size === "md" ? "text-base" : "text-[13.5px]")}>
            {formatMoneyShort(base, currency)}
          </span>
          {discount ? <DiscountPill base={base} promo={promo} className={size === "sm" ? "h-5 px-1.5 text-[11.5px]" : "@max-xs:h-6 @max-xs:px-2 @max-xs:text-xs"} /> : null}
        </>
      ) : null}
    </span>
  );
}
