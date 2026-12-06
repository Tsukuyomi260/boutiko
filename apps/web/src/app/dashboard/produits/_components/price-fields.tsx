"use client";

import { Plus, X } from "lucide-react";
import { Field } from "@/components/ui/field";
import { formatMoney } from "@/lib/format";
import { currencySuffix, discountPercent, formatPriceTyping, parsePrice } from "@/lib/products";

type PriceFieldsProps = {
  currency: string;
  base: string;
  onBase: (v: string) => void;
  promo: string;
  onPromo: (v: string) => void;
  showPromo: boolean;
  onShowPromo: (v: boolean) => void;
  errors?: { base?: string; promo?: string };
};

/**
 * Prix de base + prix promotionnel (facultatif).
 * Le prix promotionnel est celui payé ; le prix de base est affiché barré.
 */
export function PriceFields({ currency, base, onBase, promo, onPromo, showPromo, onShowPromo, errors }: PriceFieldsProps) {
  const baseValue = parsePrice(base, currency);
  const promoValue = showPromo ? parsePrice(promo, currency) : null;
  const validPromo = baseValue != null && promoValue != null && promoValue < baseValue;
  const numeric = currency === "XOF" || currency === "XAF" || currency === "GNF";

  return (
    <div className="flex flex-col gap-3">
      <Field
        label="Prix de base"
        name="basePrice"
        inputMode={numeric ? "numeric" : "decimal"}
        placeholder="15 000"
        value={base}
        onChange={(e) => onBase(formatPriceTyping(e.target.value, currency))}
        error={errors?.base}
        hint={baseValue === 0 ? "Produit gratuit : idéal pour se faire connaître." : undefined}
        suffix={currencySuffix(currency)}
        className="[&>div]:h-12"
      />

      {showPromo ? (
        <div className="flex flex-col gap-3 rounded-card bg-tint/60 p-3.5 motion-safe:animate-fade-in">
          <div className="flex items-start gap-2">
            <Field
              label="Prix promotionnel"
              name="promoPrice"
              inputMode={numeric ? "numeric" : "decimal"}
              placeholder="7 500"
              value={promo}
              onChange={(e) => onPromo(formatPriceTyping(e.target.value, currency))}
              error={errors?.promo}
              suffix={currencySuffix(currency)}
              className="flex-1 [&>div]:h-12"
              autoFocus={promo === ""}
            />
            <button
              type="button"
              aria-label="Retirer le prix promotionnel"
              onClick={() => {
                onPromo("");
                onShowPromo(false);
              }}
              className="pressable mt-[26px] flex size-12 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-white hover:text-ink"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          {/* Aperçu de ce que verra l'acheteur */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
            <span className="text-ink-muted">Affiché :</span>
            {validPromo ? (
              <>
                <strong className="text-base font-bold text-brand tabular-nums">{formatMoney(promoValue, currency)}</strong>
                <span className="text-ink-muted tabular-nums line-through">{formatMoney(baseValue, currency)}</span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-ink">
                  −{discountPercent(baseValue, promoValue)} %
                </span>
              </>
            ) : (
              <span className="text-ink-muted">le prix promotionnel doit être plus bas que le prix de base.</span>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onShowPromo(true)}
          className="pressable -ml-1 flex h-9 w-fit items-center gap-1.5 rounded-[8px] px-1 text-[13px] font-semibold text-brand-2 hover:bg-subtle"
        >
          <Plus aria-hidden className="size-4" strokeWidth={2.4} />
          Ajouter un prix promotionnel
        </button>
      )}
    </div>
  );
}
