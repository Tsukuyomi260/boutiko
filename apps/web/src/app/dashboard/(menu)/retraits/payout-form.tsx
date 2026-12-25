"use client";

import { useId, useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { CountryPicker } from "@/components/storefront/country-picker";
import { NetworkTile } from "@/components/storefront/network-logo";
import { NetworkPicker } from "@/components/storefront/network-picker";
import { PhoneField } from "@/components/storefront/phone-field";
import { Amount } from "@/components/ui/amount";
import { Button, DrawnCheck, type ButtonState } from "@/components/ui/button";
import { Choice, ChoiceMark } from "@/components/ui/choice";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { findNetwork, payCountry } from "@/lib/payment-networks";
import { checkPayout, minPayout, type PayoutAccount, type PayoutError } from "@/lib/payouts";
import { withDial } from "@/lib/phone";
import { currencySuffix, formatPriceTyping, priceToInput } from "@/lib/products";
import { useErrorFocus } from "@/lib/use-error-focus";
import { requestPayout } from "./actions";

type PayoutFormProps = {
  available: number;
  currency: string;
  /** Comptes déjà utilisés, le dernier en premier. */
  accounts: PayoutAccount[];
  /** Pays proposé pour un nouveau compte. */
  country: string | null;
};

/** « Un autre compte » dans la liste des comptes. */
const OTHER = -1;

/** Un seul opérateur dans le pays : inutile de le faire choisir. */
const onlyNetwork = (country: string) => {
  const { networks } = payCountry(country);
  return networks.length === 1 ? networks[0].code : "";
};

export function PayoutForm({ available, currency, accounts, country }: PayoutFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const accountsId = useId();

  const emptyAccount = (): PayoutAccount => {
    const { code } = payCountry(country);
    return { country: code, network: onlyNetwork(code), phone: "", holder: "" };
  };

  /** null : tout le solde. Il suit donc les ventes qui arrivent pendant la saisie. */
  const [typed, setTyped] = useState<string | null>(null);
  const [chosen, setChosen] = useState(accounts.length > 0 ? 0 : OTHER);
  const [other, setOther] = useState(emptyAccount);
  const [error, setError] = useState<PayoutError | null>(null);
  /** Demande vérifiée, affichée dans la fenêtre de confirmation. */
  const [review, setReview] = useState<{ amount: number; account: PayoutAccount } | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  useErrorFocus(form, error);

  const everything = priceToInput(available, currency);
  const amount = typed ?? everything;
  const account = accounts[chosen] ?? other;
  const errorOn = (field: PayoutError["field"]) => (error?.field === field ? error?.message : undefined);

  function edit(patch: Partial<PayoutAccount>) {
    setError(null);
    setOther((a) => ({ ...a, ...patch }));
  }

  function check(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkPayout({ ...account, amount }, currency, available);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError(null);
    setReview(checked);
    sheet.current?.showModal();
  }

  async function confirm() {
    if (!review) return;
    setState("loading");
    setError(null);
    const res = await requestPayout({ ...review.account, amount: priceToInput(review.amount, currency) }).catch(() => null);
    if (res?.ok) {
      setState("success");
      return;
    }
    setState("idle");
    setError(res?.error ?? { message: "Pas de connexion. Vérifiez l'historique avant de réessayer." });
    // Un champ à corriger : retour au formulaire.
    if (res?.error.field) sheet.current?.close();
  }

  function onClose() {
    if (state !== "success") return;
    // Demande enregistrée : le formulaire repart à neuf, avec le compte qui vient de servir.
    setState("idle");
    setTyped(null);
    setChosen(0);
    setOther(emptyAccount());
  }

  return (
    <>
      <form ref={form} onSubmit={check} noValidate className="flex flex-col gap-5">
        <Field
          label="Montant"
          inputMode="numeric"
          autoComplete="off"
          value={amount}
          onChange={(e) => {
            setError(null);
            setTyped(formatPriceTyping(e.target.value, currency));
          }}
          suffix={
            <span className="flex items-center gap-2.5">
              {currencySuffix(currency)}
              {amount !== everything ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setTyped(null);
                  }}
                  className="pressable -mr-2.5 h-9 rounded-full bg-tint px-3.5 text-[13.5px] font-semibold text-brand hover:bg-tint-strong"
                >
                  Tout
                </button>
              ) : null}
            </span>
          }
          error={errorOn("amount")}
          hint={typed === null ? "Tout votre solde. Vous pouvez retirer moins." : `Minimum ${formatMoney(minPayout(currency), currency)}.`}
        />

        {accounts.length > 0 ? (
          <div role="radiogroup" aria-labelledby={accountsId} className="flex flex-col gap-2">
            <span id={accountsId} className="text-sm font-semibold">
              Envoyer vers
            </span>
            {accounts.map((a, i) => (
              <Choice
                key={`${a.network} ${a.phone}`}
                name={accountsId}
                checked={chosen === i}
                onChange={() => {
                  setError(null);
                  setChosen(i);
                }}
                className="gap-3 p-3"
              >
                <NetworkTile network={findNetwork(a.network)} />
                <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                  <span className="truncate text-[15px] font-semibold">{withDial(a.phone, a.country)}</span>
                  <span className="truncate text-[13.5px] text-ink-muted">{a.holder}</span>
                </span>
                <ChoiceMark checked={chosen === i} />
              </Choice>
            ))}
            <Choice name={accountsId} checked={chosen === OTHER} onChange={() => setChosen(OTHER)} className="gap-3 p-3">
              <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", chosen === OTHER ? "bg-white text-brand" : "bg-subtle text-ink-soft")}>
                <Plus className="size-5" strokeWidth={2} />
              </span>
              <span className="flex-1 text-[15px] font-semibold">Un autre compte</span>
              <ChoiceMark checked={chosen === OTHER} />
            </Choice>
          </div>
        ) : null}

        {chosen === OTHER ? (
          <div className="flex flex-col gap-5 motion-safe:animate-fade-in">
            <CountryPicker value={other.country} onChange={(code) => edit({ country: code, network: onlyNetwork(code) })} />
            <NetworkPicker label="Opérateur" networks={payCountry(other.country).networks} value={other.network} onChange={(network) => edit({ network })} error={errorOn("network")} />
            <PhoneField label="Numéro qui reçoit l'argent" country={other.country} value={other.phone} onChange={(phone) => edit({ phone })} error={errorOn("phone")} />
            <Field
              label="Nom du titulaire du compte"
              autoComplete="name"
              value={other.holder}
              onChange={(e) => edit({ holder: e.target.value })}
              error={errorOn("holder")}
              hint="Tel qu'il est enregistré chez l'opérateur."
            />
          </div>
        ) : null}

        <Button type="submit" size="lg">
          Continuer
          <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
        </Button>
      </form>

      <Sheet ref={sheet} title={state === "success" ? "Demande enregistrée" : "Vérifiez avant de confirmer"} onClose={onClose}>
        {review ? (
          state === "success" ? (
            <Done amount={formatMoney(review.amount, currency)} account={review.account} onClose={() => sheet.current?.close()} />
          ) : (
            <>
              <Recap review={review} currency={currency} left={available - review.amount} />
              {error && !error.field ? <FormAlert>{error.message}</FormAlert> : null}
              <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
                <Button size="lg" state={state} onClick={() => void confirm()} className="sm:flex-1">
                  Confirmer le retrait
                </Button>
                <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()} className="sm:flex-1">
                  Modifier
                </Button>
              </div>
            </>
          )
        ) : null}
      </Sheet>
    </>
  );
}

/** Ce que le vendeur doit relire : le montant, puis le numéro qui le reçoit. */
function Recap({ review: { amount, account }, currency, left }: { review: { amount: number; account: PayoutAccount }; currency: string; left: number }) {
  const network = findNetwork(account.network);
  return (
    <>
      <strong className="text-center text-[38px] leading-tight font-medium tracking-[-0.035em]">
        <Amount value={amount} currency={currency} />
      </strong>
      <div className="flex flex-col gap-3.5 rounded-card bg-tint p-[18px]">
        <div className="flex items-center gap-3.5">
          <NetworkTile network={network} size={46} />
          <div className="flex min-w-0 flex-col leading-[1.4]">
            <span className="text-sm text-ink-soft">
              {network?.label}, {payCountry(account.country).name}
            </span>
            <strong className="text-lg font-semibold tracking-[-0.01em]">{withDial(account.phone, account.country)}</strong>
            <span className="truncate text-[15px]">{account.holder}</span>
          </div>
        </div>
        <div className="flex justify-between gap-3 border-t border-brand/15 pt-3 text-[15px] text-ink-soft">
          <span>Il restera sur votre solde</span>
          <span className="font-semibold whitespace-nowrap text-ink">{formatMoney(left, currency)}</span>
        </div>
      </div>
      <p className="text-sm text-pretty text-ink-muted">Le montant est mis de côté tout de suite, puis envoyé sur ce compte après vérification.</p>
    </>
  );
}

function Done({ amount, account, onClose }: { amount: string; account: PayoutAccount; onClose: () => void }) {
  return (
    <>
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-accent text-accent-ink">
          <DrawnCheck size={36} />
        </span>
        <p className="max-w-[340px] text-[15px] text-pretty text-ink-soft">
          Nous vérifions votre demande, puis nous envoyons <strong className="font-semibold text-ink">{amount}</strong> au{" "}
          <strong className="font-semibold whitespace-nowrap text-ink">{withDial(account.phone, account.country)}</strong>. Suivez-la dans l&apos;historique.
        </p>
      </div>
      <Button size="lg" onClick={onClose}>
        Terminé
      </Button>
    </>
  );
}
