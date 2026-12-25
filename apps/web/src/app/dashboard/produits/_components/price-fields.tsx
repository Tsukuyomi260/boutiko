"use client";

import { TriangleAlert, Wallet } from "lucide-react";
import { Field } from "@/components/ui/field";
import { HintCard } from "@/components/ui/hint-card";
import { COMMISSION_BPS, netOf } from "@/lib/fees";
import { formatMoneyShort, minorUnit } from "@/lib/format";
import { currencySuffix, formatPriceTyping, parsePrice } from "@/lib/products";

type PriceFieldsProps = {
  currency: string;
  base: string;
  onBase: (v: string) => void;
  promo: string;
  onPromo: (v: string) => void;
  errors?: { base?: string; promo?: string };
};

/**
 * Prix de base et prix promo (laissé vide : pas de promotion), puis ce que le vendeur touche.
 * L'acheteur paie le prix promo ; le prix de base est affiché barré.
 */
export function PriceFields({ currency, base, onBase, promo, onPromo, errors }: PriceFieldsProps) {
  const baseValue = parsePrice(base, currency);
  const promoValue = parsePrice(promo, currency);
  const field = { inputMode: minorUnit(currency) === 0 ? "numeric" : "decimal", autoComplete: "off", suffix: <Suffix currency={currency} /> } as const;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 items-start gap-3 sm:gap-4">
        <Field
          label="Prix de base"
          name="basePrice"
          placeholder="7 500"
          value={base}
          onChange={(e) => onBase(formatPriceTyping(e.target.value, currency))}
          error={errors?.base}
          {...field}
        />
        <Field
          label="Prix promo"
          name="promoPrice"
          placeholder="Facultatif"
          value={promo}
          onChange={(e) => onPromo(formatPriceTyping(e.target.value, currency))}
          error={errors?.promo}
          {...field}
        />
      </div>
      <Earnings base={baseValue} promo={promoValue} currency={currency} />
    </div>
  );
}

/** « F CFA » prend trop de place dans un champ étroit : « F » sur téléphone. */
function Suffix({ currency }: { currency: string }) {
  if (currency !== "XOF" && currency !== "XAF") return currencySuffix(currency);
  return (
    <>
      F<span className="max-sm:hidden"> CFA</span>
    </>
  );
}

/** Ce que le vendeur reçoit à chaque vente, commission déduite. */
function Earnings({ base, promo, currency }: { base: number | null; promo: number | null; currency: string }) {
  const rate = `${COMMISSION_BPS / 100} %`;
  const wrong = base != null && promo != null && promo >= base;
  const paid = promo ?? base;
  const [title, text] = wrong
    ? ["Prix promo trop élevé", "Il doit être plus bas que le prix de base."]
    : paid == null
      ? [`Vous gardez ${100 - COMMISSION_BPS / 100} % de chaque vente`, `Commission de ${rate}, sans abonnement.`]
      : paid === 0
        ? ["Produit gratuit", "Idéal pour vous faire connaître."]
        : [`Vous recevez ${formatMoneyShort(netOf(paid), currency)} par vente`, `Commission de ${rate} déjà déduite.`];
  return (
    <HintCard icon={wrong ? TriangleAlert : Wallet} title={title} warning={wrong}>
      {text}
    </HintCard>
  );
}
