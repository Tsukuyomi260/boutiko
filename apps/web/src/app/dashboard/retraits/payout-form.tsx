"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Info } from "lucide-react";
import { CountryPicker } from "@/components/storefront/country-picker";
import { Flag } from "@/components/storefront/flag";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { payCountry } from "@/lib/payment-networks";
import { currencySuffix, formatPriceTyping, priceToInput } from "@/lib/products";
import { requestPayout } from "./actions";

type Errors = Partial<Record<"amount" | "network" | "phone" | "holder", string>>;

export function PayoutForm({
  available,
  min,
  currency,
  defaults,
}: {
  available: number;
  min: number;
  currency: string;
  defaults: { country: string; network: string; phone: string; holder: string };
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(available >= min ? priceToInput(available, currency) : "");
  const [country, setCountry] = useState(payCountry(defaults.country).code);
  const [network, setNetwork] = useState(defaults.network);
  const [phone, setPhone] = useState(defaults.phone);
  const [holder, setHolder] = useState(defaults.holder);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  const c = payCountry(country);
  const disabled = available < min;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBanner(null);
    setState("loading");
    const res = await requestPayout({ amount, country, network, phone, holder });
    if (!res.ok) {
      setState("idle");
      if (res.field) setErrors({ [res.field]: res.error });
      else setBanner(res.error);
      return;
    }
    setState("success");
    router.refresh();
    setTimeout(() => setState("idle"), 1800);
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4 rounded-panel border border-line-strong p-4 lg:p-5">
      <h2 className="text-[17px] font-bold">Nouveau retrait</h2>

      {disabled ? (
        <p className="flex items-start gap-2 rounded-field bg-subtle px-3 py-2.5 text-[13px] text-ink-soft">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          Retrait possible dès {formatMoney(min, currency)} de solde disponible.
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Field
          label="Montant"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(formatPriceTyping(e.target.value, currency))}
          suffix={currencySuffix(currency)}
          error={errors.amount}
          disabled={disabled}
        />
        {!disabled ? (
          <button type="button" onClick={() => setAmount(priceToInput(available, currency))} className="w-fit text-[13px] font-semibold text-brand-2 hover:text-brand">
            Tout retirer ({formatMoney(available, currency)})
          </button>
        ) : null}
      </div>

      <CountryPicker
        value={country}
        onChange={(code) => {
          setCountry(code);
          setNetwork("");
        }}
      />

      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Opérateur">
        <span className="text-sm font-medium">Opérateur</span>
        <div className="grid grid-cols-2 gap-2">
          {c.networks.map((n) => {
            const active = network === n.code;
            return (
              <button
                key={n.code}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => setNetwork(n.code)}
                className={cn(
                  "pressable flex h-12 items-center gap-2 rounded-[12px] border bg-white px-3 text-left text-sm font-semibold",
                  active ? "border-2 border-brand px-[11px]" : "border-line-strong hover:border-[#c9c9cd]",
                )}
              >
                <NetworkLogo network={n} size={22} />
                <span className="flex-1 truncate">{n.label}</span>
                {active ? <Check aria-hidden className="size-4 text-brand" strokeWidth={3} /> : null}
              </button>
            );
          })}
        </div>
        {errors.network ? <span className="text-[13px] text-danger">{errors.network}</span> : null}
      </div>

      <Field
        label="Numéro qui reçoit l'argent"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
        prefix={
          <span className="flex items-center gap-1.5">
            <Flag code={c.code} />+{c.dial}
          </span>
        }
        error={errors.phone}
        disabled={disabled}
      />
      <Field
        label="Nom du titulaire du compte"
        autoComplete="name"
        value={holder}
        onChange={(e) => setHolder(e.target.value)}
        error={errors.holder}
        hint="Tel qu'enregistré chez l'opérateur."
        disabled={disabled}
      />

      {banner ? <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger">{banner}</p> : null}

      <Button type="submit" size="lg" state={state} disabled={disabled}>
        Demander le retrait
      </Button>
      <p className="text-center text-xs text-ink-muted">Le montant est mis de côté tout de suite, puis envoyé sur ce compte après vérification.</p>
    </form>
  );
}
