"use client";

import { useRef, useState } from "react";
import { Dices, Plus, Tag, TriangleAlert } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { HintCard } from "@/components/ui/hint-card";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { callAction } from "@/lib/call-action";
import { netOf } from "@/lib/fees";
import { formatMoneyShort } from "@/lib/format";
import { currencySuffix, formatPriceTyping, parsePrice } from "@/lib/products";
import { checkPromo, cleanPromoCode, priceWithPromo, type PromoField, type PromoInput, type PromoType } from "@/lib/promos";
import { useErrorFocus } from "@/lib/use-error-focus";
import { createPromo } from "./actions";

type Product = { id: string; name: string; price: number };

export type PromoFormProps = {
  /** Produits payants de la boutique. */
  products: Product[];
  currency: string;
  timeZone: string;
  /** Aujourd'hui dans la boutique, « 2026-12-25 ». */
  today: string;
  /** Codes déjà pris : on ne les propose pas. */
  taken: string[];
};

/** Bouton « Nouveau code » et sa fenêtre. `inHeader` : libellé court sur téléphone, à côté du titre de la page. */
export function NewPromo({ inHeader, ...props }: PromoFormProps & { inHeader?: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  // Un formulaire neuf après chaque code créé. Fermé sans créer, la saisie reste.
  const [round, setRound] = useState(0);

  return (
    <>
      <Button onClick={() => sheet.current?.showModal()}>
        <Plus aria-hidden className="turn" strokeWidth={2.4} />
        <span>
          Nouveau<span className={inHeader ? "max-sm:sr-only" : undefined}> code</span>
        </span>
      </Button>
      <Sheet ref={sheet} title="Nouveau code promo" description="Vos clients le tapent avant de payer." className="sm:max-w-[560px]">
        <PromoForm
          key={round}
          {...props}
          onCreated={() => {
            sheet.current?.close();
            setRound((r) => r + 1);
          }}
        />
      </Sheet>
    </>
  );
}

const EMPTY: PromoInput = { code: "", type: "percent", value: "", productId: "", maxUses: "", endsAt: "" };
/** Suivis de la réduction : « PROMO10 », « MERCI10 »… faciles à dire et à retenir. */
const WORDS = ["PROMO", "MERCI", "OFFRE", "CADEAU", "BIENVENUE", "VIP"];

function PromoForm({ products, currency, timeZone, today, taken, onCreated }: PromoFormProps & { onCreated: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState(EMPTY);
  /** null : le code suit notre idée, tant que le vendeur n'a pas écrit le sien. */
  const [ownCode, setOwnCode] = useState<string | null>(null);
  const [idea, setIdea] = useState(0);
  const [error, setError] = useState<{ error: string; field?: PromoField } | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  useErrorFocus(form, error);

  const ideas = WORDS.map((word) => word + input.value.replace(/\D/g, "")).filter((code) => !taken.includes(code));
  const code = ownCode ?? ideas[idea % ideas.length] ?? "";
  const errorOn = (field: PromoField) => (error?.field === field ? error.error : undefined);

  function edit(patch: Partial<PromoInput>) {
    setError(null);
    setInput((i) => ({ ...i, ...patch }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const promo = { ...input, code };
    const checked = checkPromo(promo, currency, timeZone);
    if (!checked.ok) {
      setError(checked);
      return;
    }
    setError(null);
    setState("loading");
    const res = await callAction(createPromo(promo));
    if (!res.ok) {
      setState("idle");
      setError(res);
      return;
    }
    setState("success");
    setTimeout(onCreated, 700);
  }

  return (
    <form ref={form} onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <Field
        label="Réduction"
        inputMode="numeric"
        autoComplete="off"
        placeholder={input.type === "percent" ? "10" : "1\u00a0000"}
        value={input.value}
        onChange={(e) => edit({ value: input.type === "percent" ? e.target.value.replace(/\D/g, "").slice(0, 3) : formatPriceTyping(e.target.value, currency) })}
        suffix={
          <Segmented<PromoType>
            ariaLabel="Réduction en pourcentage ou en montant"
            options={[
              { value: "percent", label: "%" },
              { value: "fixed", label: currencySuffix(currency) },
            ]}
            defaultValue="percent"
            onChange={(type) => edit({ type, value: "" })}
            className="-mr-3.5"
          />
        }
        error={errorOn("value")}
      />
      <NewPrice input={input} products={products} currency={currency} />
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-3">
        <Field
          label="Code"
          value={code}
          onChange={(e) => {
            setError(null);
            setOwnCode(cleanPromoCode(e.target.value));
          }}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          suffix={
            <button
              type="button"
              aria-label="Proposer un autre code"
              title="Proposer un autre code"
              onClick={() => {
                setError(null);
                setOwnCode(null);
                setIdea((i) => i + 1);
              }}
              className="pressable -mr-2.5 flex size-10 items-center justify-center rounded-full bg-tint text-brand hover:bg-tint-strong"
            >
              <Dices aria-hidden className="size-[19px]" strokeWidth={2} />
            </button>
          }
          error={errorOn("code")}
          className="[&_input]:font-bold [&_input]:tracking-[0.03em]"
        />
        <SelectField label="Produit concerné" value={input.productId} onChange={(e) => edit({ productId: e.target.value })}>
          <option value="">Tous les produits</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 items-start gap-3">
          <Field
            label="Utilisations max."
            inputMode="numeric"
            autoComplete="off"
            placeholder="50"
            value={input.maxUses}
            onChange={(e) => edit({ maxUses: e.target.value.replace(/\D/g, "").slice(0, 7) })}
            error={errorOn("maxUses")}
          />
          <Field
            label="Valable jusqu'au"
            type="date"
            min={today}
            value={input.endsAt}
            onChange={(e) => edit({ endsAt: e.target.value })}
            // Tout le champ ouvre le calendrier, pas seulement sa petite icône.
            onClick={(e) => e.currentTarget.showPicker?.()}
            error={errorOn("endsAt")}
          />
        </div>
        <p className="text-[13.5px] text-ink-muted">Laissez vide pour un code sans limite.</p>
      </div>
      {error && !error.field ? <FormAlert>{error.error}</FormAlert> : null}
      <Button type="submit" size="lg" state={state}>
        Créer le code
      </Button>
    </form>
  );
}

/** Ce que la réduction donne sur un vrai produit. Prévient quand un produit devient gratuit. */
function NewPrice({ input, products, currency }: { input: PromoInput; products: Product[]; currency: string }) {
  const { type, productId } = input;
  const value = (type === "percent" ? Number(input.value) : parsePrice(input.value, currency)) || 0;
  const concerned = productId ? products.filter((p) => p.id === productId) : products;
  if (concerned.length === 0) return null;

  if (!value || (type === "percent" && value > 100)) {
    return (
      <HintCard icon={Tag} title="Nouveau prix">
        Tapez la réduction pour le voir.
      </HintCard>
    );
  }

  const free = concerned.filter((p) => priceWithPromo(p.price, type, value) === 0);
  if (free.length > 0) {
    const [first] = free;
    return (
      <HintCard warning icon={TriangleAlert} title={free.length === 1 ? `«\u00a0${first.name}\u00a0» devient gratuit` : `${free.length} produits deviennent gratuits`}>
        {type === "percent" ? "Vos clients ne paieront rien avec ce code." : free.length === 1 ? `Il coûte ${formatMoneyShort(first.price, currency)}.` : "Ils coûtent moins cher que la réduction."}
      </HintCard>
    );
  }

  const [example] = concerned;
  const price = priceWithPromo(example.price, type, value);
  return (
    <HintCard icon={Tag} title={`${formatMoneyShort(price, currency)} au lieu de ${formatMoneyShort(example.price, currency)}`}>
      <span className="line-clamp-1">
        Vous recevez {formatMoneyShort(netOf(price), currency)}
        {productId ? " par vente." : ` · ${example.name}`}
      </span>
    </HintCard>
  );
}
