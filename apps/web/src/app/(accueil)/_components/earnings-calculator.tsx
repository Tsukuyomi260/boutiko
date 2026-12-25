"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { commissionOn, netOf } from "@/lib/fees";
import { formatMoney, formatMoneyShort } from "@/lib/format";
import { formatPriceTyping, parsePrice, priceToInput } from "@/lib/products";

const PRESETS = [2000, 5000, 10000, 25000];

/** « Combien je reçois ? » : le calcul de la commission, en direct. */
export function EarningsCalculator() {
  const id = useId();
  const [price, setPrice] = useState(priceToInput(5000, "XOF"));
  const amount = Math.min(parsePrice(price, "XOF") ?? 0, 100_000_000);

  return (
    <div className="flex flex-col gap-5 rounded-panel bg-white p-5 text-ink sm:p-7">
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          Prix de votre produit
        </label>
        <div className="flex h-16 items-center gap-3 rounded-field border-[1.5px] border-field px-5 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/14">
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={price}
            onChange={(e) => setPrice(formatPriceTyping(e.target.value, "XOF").slice(0, 11))}
            className="h-full min-w-0 flex-1 bg-transparent text-2xl font-semibold tracking-[-0.02em] outline-none focus-visible:outline-none"
          />
          <span className="text-base font-medium text-ink-muted">F CFA</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={amount === preset}
              onClick={() => setPrice(priceToInput(preset, "XOF"))}
              className={cn(
                "pressable h-11 rounded-full text-sm font-semibold whitespace-nowrap",
                amount === preset ? "bg-dark text-white" : "bg-subtle text-ink-soft hover:bg-line-strong hover:text-ink",
              )}
            >
              {priceToInput(preset, "XOF")}
            </button>
          ))}
        </div>
      </div>

      <dl aria-live="polite" className="flex flex-col gap-3 border-t border-line-strong pt-5">
        <div className="flex justify-between gap-3 text-[15.5px]">
          <dt className="text-ink-soft">Commission Boutiko, 10&nbsp;%</dt>
          <dd className="font-medium whitespace-nowrap">− {formatMoneyShort(commissionOn(amount))}</dd>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <dt className="pb-1 text-[17px] font-semibold">Vous recevez</dt>
          <dd className="text-[34px] leading-none font-semibold tracking-[-0.04em] whitespace-nowrap text-brand sm:text-[40px]">{formatMoney(netOf(amount))}</dd>
        </div>
      </dl>
    </div>
  );
}
