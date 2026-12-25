import { cn } from "@/lib/cn";
import { moneyParts } from "@/lib/format";

/** Montant avec l'unité plus petite que le nombre. La taille du texte se règle sur le parent ou avec `className`. */
export function Amount({ value, currency, short, className }: { value: number; currency: string; /** « F » au lieu de « F CFA ». */ short?: boolean; className?: string }) {
  const { number, unit } = moneyParts(value, currency, short);
  return (
    // Les grands chiffres sont resserrés : on redonne un peu d'air entre les milliers.
    <span className={cn("whitespace-nowrap [word-spacing:0.07em]", className)}>
      {number}
      {unit ? <span className="ml-[0.24em] text-[0.54em] tracking-[-0.02em] [word-spacing:0]">{unit}</span> : null}
    </span>
  );
}
