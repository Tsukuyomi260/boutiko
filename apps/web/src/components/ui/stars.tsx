import type { CSSProperties } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { average, formatRating, reviewCount, type Rating } from "@/lib/reviews";

/** Note en cinq étoiles, remplies au dixième près. */
export function Stars({ value, size = 16, className }: { value: number; size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${Number.isInteger(value) ? value : formatRating(value)} sur 5`}
      className={cn("stars", className)}
      style={{ "--star": `${size}px`, "--fill": `${value * 20}%` } as CSSProperties}
    />
  );
}

/** « ★ 4,8 (12) » : la note en tout petit, sur une carte. */
export function RatingTag({ rating, className }: { rating: Rating; className?: string }) {
  const value = formatRating(average(rating));
  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] text-ink-muted", className)}>
      <Star aria-hidden className="size-3.5 fill-star text-star" strokeWidth={2} />
      <span className="sr-only">{`Note : ${value} sur 5, ${reviewCount(rating.count)}`}</span>
      <span aria-hidden className="font-semibold text-ink">
        {value}
      </span>
      <span aria-hidden>({rating.count})</span>
    </span>
  );
}
