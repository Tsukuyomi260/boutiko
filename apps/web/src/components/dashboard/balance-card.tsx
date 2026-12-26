import { ArrowUpFromLine } from "lucide-react";
import { Amount } from "@/components/ui/amount";
import { ButtonLink } from "@/components/ui/button";
import { BagWatermark } from "@/components/ui/logo";
import { cn } from "@/lib/cn";
import { formatMoney, formatMoneyShort, formatNumber } from "@/lib/format";
import { minPayout } from "@/lib/payouts";

type BalanceCardProps = {
  /** Total des ventes. Donné, il s'affiche à la place du solde : la vue d'ensemble montre ce que la boutique a vendu. */
  revenue?: number;
  available: number;
  /** Ventes payées, pas encore retirables. */
  pending: number;
  currency: string;
  /** La boutique a déjà vendu. */
  started: boolean;
  className?: string;
};

/** Taille du grand montant selon sa longueur, pour qu'il tienne toujours sur une ligne. */
export const balanceSize = (text: string) =>
  text.length <= 9 ? "text-[39px] lg:text-[50px]" : text.length <= 11 ? "text-[34px] lg:text-[42px]" : "text-[28px] lg:text-[34px]";

/** Solde disponible, ou chiffre d'affaires, et bouton « Retirer » : la carte la plus visible du tableau de bord. */
export function BalanceCard({ revenue, available, pending, currency, started, className }: BalanceCardProps) {
  const min = minPayout(currency);
  const total = revenue !== undefined;
  const amount = revenue ?? available;
  return (
    <section
      aria-labelledby="solde"
      className={cn("relative flex flex-col justify-between gap-4 overflow-hidden rounded-[28px] bg-brand p-5 text-white lg:gap-[26px] lg:rounded-panel lg:px-7 lg:py-[26px]", className)}
    >
      <BagWatermark className="-top-6 -right-[34px] size-[186px] lg:-top-[22px] lg:-right-[84px] lg:size-80" />
      <div className="relative flex flex-col gap-px lg:gap-1">
        <h2 id="solde" className="text-sm font-medium text-on-brand lg:text-[15px]">
          {total ? "Chiffre d'affaires" : "Solde disponible"}
        </h2>
        <strong className={cn("leading-[1.15] font-medium tracking-[-0.035em]", balanceSize(formatNumber(amount)))}>
          <Amount value={amount} currency={currency} />
        </strong>
        <p className="hidden text-sm text-on-brand lg:block">{total ? "Total de vos ventes depuis l'ouverture de la boutique." : "Votre part des ventes, commission déjà déduite."}</p>
        <Pending amount={pending} currency={currency} className="lg:hidden" />
      </div>
      <div className="relative flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        {available >= min ? (
          <ButtonLink href="/dashboard/retraits" variant="accent" className="h-[50px] w-full pl-5 text-base lg:h-12 lg:w-auto lg:text-[15px]">
            <ArrowUpFromLine aria-hidden strokeWidth={2.3} />
            Retirer
          </ButtonLink>
        ) : (
          <span className="text-sm text-on-brand">
            {total && started
              ? `Retrait possible dès ${formatMoney(min, currency)} de solde disponible.`
              : available > 0
                ? `Retrait possible dès ${formatMoney(min, currency)}.`
                : started
                  ? "L'argent de vos prochaines ventes arrivera ici."
                  : "Dès votre première vente, l'argent arrive ici."}
          </span>
        )}
        <Pending amount={pending} currency={currency} className="hidden lg:inline" />
      </div>
    </section>
  );
}

function Pending({ amount, currency, className }: { amount: number; currency: string; className?: string }) {
  if (amount <= 0) return null;
  return (
    <span className={cn("text-[13.5px] text-on-brand lg:text-sm", className)}>
      <strong className="font-bold text-white">{formatMoneyShort(amount, currency)}</strong> en attente
    </span>
  );
}
