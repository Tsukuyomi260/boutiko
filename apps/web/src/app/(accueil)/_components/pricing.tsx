import { Check } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { EarningsCalculator } from "./earnings-calculator";
import { sectionTitle } from "./section";

const INCLUDED = [
  "Aucun abonnement, aucun frais d'ouverture",
  "Produits, visites et commandes sans limite",
  `Retrait dès ${formatMoney(1000)} vers votre Mobile Money`,
];

export function Pricing() {
  return (
    <section id="tarif" className="mx-3 scroll-mt-24 rounded-[32px] bg-dark text-white lg:mx-4">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-9 px-5 py-12 sm:px-10 lg:grid-cols-[minmax(0,1fr)_480px] lg:items-center lg:gap-16 lg:py-20">
        <div className="flex flex-col gap-6 px-1 lg:gap-8">
          <h2 className={sectionTitle}>
            <span className="mb-1 block text-[88px] leading-none tracking-[-0.06em] text-accent lg:mb-3 lg:text-[148px]">10&nbsp;%</span>
            par vente, et rien d&apos;autre.
          </h2>
          <ul className="flex flex-col gap-3 text-[16.5px] text-on-brand">
            {INCLUDED.map((line) => (
              <li key={line} className="flex items-start gap-3">
                <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={2.6} />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <EarningsCalculator />
      </div>
    </section>
  );
}
