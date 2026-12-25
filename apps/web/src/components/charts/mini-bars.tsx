import { cn } from "@/lib/cn";

/** Tendance en petites barres, sans axe : les `strong` dernières sont en foncé. */
export function MiniBars({ values, strong = 7, className }: { values: number[]; strong?: number; className?: string }) {
  const max = Math.max(...values, 1);
  return (
    <div aria-hidden className={cn("flex h-[52px] items-end gap-0.5", className)}>
      {values.map((v, i) => (
        <span
          key={i}
          className={cn("flex-1 rounded-t-[3px]", i >= values.length - strong ? "bg-brand" : "bg-bar")}
          style={{ height: v > 0 ? `${Math.max(8, Math.round((v / max) * 100))}%` : 2 }}
        />
      ))}
    </div>
  );
}
