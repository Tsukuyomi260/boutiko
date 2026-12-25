"use client";

import { useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import { checkPromo } from "@/app/boutique/actions";
import { Amount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { cleanPromoCode } from "@/lib/promos";
import { Price } from "./price";
import { ProductCover } from "./product-card";

export type CheckoutProduct = {
  id: string;
  slug: string;
  type: ProductType;
  name: string;
  coverUrl: string | null;
  base: number;
  promo: number | null;
  currency: string;
};

type AppliedPromo = { code: string; discount: number; total: number; label: string };

/** Code promo : saisie, vérification auprès du serveur, remise appliquée. */
export function usePromo(storeSlug: string, productSlug: string) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [applied, setApplied] = useState<AppliedPromo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Renvoie la remise, ou null si le code est refusé (le message s'affiche sous le champ). */
  async function apply(): Promise<AppliedPromo | null> {
    const code = input.trim();
    if (!code || busy) return null;
    setBusy(true);
    setError(null);
    const res = await checkPromo(storeSlug, productSlug, code).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setApplied(res);
      return res;
    }
    setError(res?.error ?? "Pas de connexion. Réessayez.");
    return null;
  }

  return {
    open,
    input,
    applied,
    error,
    busy,
    apply,
    show: () => setOpen(true),
    type: (value: string) => {
      setError(null);
      setInput(cleanPromoCode(value));
    },
    remove: () => {
      setApplied(null);
      setInput("");
      setOpen(false);
    },
  };
}

type CheckoutSummaryProps = {
  product: CheckoutProduct;
  total: number;
  promo: ReturnType<typeof usePromo>;
  /** Paiement lancé : le code promo ne se change plus. */
  locked: boolean;
  className?: string;
};

/** Ce que l'acheteur achète, son code promo et le total. */
export function CheckoutSummary({ product, total, promo, locked, className }: CheckoutSummaryProps) {
  const { applied } = promo;
  const { currency } = product;
  return (
    <section aria-label="Votre commande" className={cn("rounded-card bg-tint p-3.5 lg:rounded-panel lg:p-6", className)}>
      <div className="flex items-center gap-3.5 lg:gap-4">
        <ProductCover type={product.type} url={product.coverUrl} thumb eager className="size-[68px] rounded-[18px] bg-white lg:size-[88px] lg:rounded-[22px]" iconClassName="size-7" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] text-ink-muted max-lg:hidden">{PRODUCT_TYPES[product.type].label}</span>
          <strong className="line-clamp-2 text-base leading-snug font-semibold tracking-[-0.02em] break-words lg:text-[17px]">{product.name}</strong>
          <Price base={product.base} promo={product.promo} currency={currency} size="sm" />
        </div>
      </div>

      {product.base > 0 && !(locked && !applied) ? (
        <div className="mt-3.5 border-t border-black/8 pt-1.5 lg:mt-5 lg:pt-3">
          {applied ? (
            <div className="flex min-h-11 items-center gap-3 text-[15px] motion-safe:animate-fade-in">
              <span className="min-w-0 flex-1 leading-snug">
                Code <strong className="font-semibold break-all">{applied.code}</strong>
              </span>
              <strong className="font-semibold whitespace-nowrap">−{formatMoney(applied.discount, currency)}</strong>
              {locked ? null : (
                <button type="button" aria-label="Retirer le code promo" onClick={promo.remove} className="pressable -mr-2 flex size-11 items-center justify-center rounded-full text-ink-muted hover:bg-black/5 hover:text-ink">
                  <X aria-hidden className="size-[18px]" strokeWidth={2.2} />
                </button>
              )}
            </div>
          ) : promo.open ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void promo.apply();
              }}
              noValidate
              className="flex flex-col gap-2 py-2"
            >
              <div className="flex gap-2">
                <Input
                  // Le champ vient d'être demandé : on y place le curseur.
                  autoFocus
                  value={promo.input}
                  onChange={(e) => promo.type(e.target.value)}
                  placeholder="Code promo"
                  aria-label="Code promo"
                  aria-describedby={promo.error ? "promo-error" : undefined}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  invalid={Boolean(promo.error)}
                  className="h-12"
                />
                <Button type="submit" variant="secondary" state={promo.busy ? "loading" : "idle"} disabled={!promo.input}>
                  Appliquer
                </Button>
              </div>
              {promo.error ? (
                <p id="promo-error" role="alert" className="text-[13.5px] font-medium text-danger">
                  {promo.error}
                </p>
              ) : null}
            </form>
          ) : (
            <button type="button" onClick={promo.show} className="pressable flex h-11 w-full items-center gap-2.5 rounded-[14px] text-left text-[15px] font-medium text-ink-soft hover:text-ink">
              <Tag aria-hidden className="size-[18px] text-brand" strokeWidth={2} />
              <span className="flex-1">J&apos;ai un code promo</span>
              <Plus aria-hidden className="size-[18px]" strokeWidth={2.2} />
            </button>
          )}
        </div>
      ) : null}

      {/* Sur téléphone, le prix est déjà juste au-dessus : le total ne sert qu'avec une remise. */}
      <div className={cn("mt-1.5 flex items-baseline justify-between gap-3 border-t border-black/8 pt-3.5 lg:mt-3 lg:pt-5", !applied && "max-lg:hidden")}>
        <span className="text-base font-medium">Total</span>
        <strong className="text-[25px] leading-tight font-bold tracking-[-0.035em] lg:text-[30px]">{total ? <Amount value={total} currency={currency} /> : "Gratuit"}</strong>
      </div>
    </section>
  );
}
