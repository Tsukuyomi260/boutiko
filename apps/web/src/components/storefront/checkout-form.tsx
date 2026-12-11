"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, CreditCard, Lock, RotateCcw, Smartphone } from "lucide-react";
import { checkPromo, pollOrder, startCheckout, type Failure } from "@/app/boutique/actions";
import { LoadingDots } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import type { BuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { formatMoney, minorUnit } from "@/lib/format";
import { CARD, CARD_ENABLED, PAY_COUNTRIES, payCountry, PREPAY_OTP, type PayNetwork } from "@/lib/payment-networks";
import { CountryPicker } from "./country-picker";
import { Flag } from "./flag";
import { trackPixel } from "./meta-pixel";
import { BuyButton } from "./buy-button";
import { NetworkLogo } from "./network-logo";

type Props = {
  storeSlug: string;
  /** Préfixe des liens de la boutique (« » sur le sous-domaine). */
  basePath: string;
  defaultCountry: string | null;
  product: { id: string; slug: string; name: string; amount: number; currency: string };
  /** Animation du bouton choisie par le vendeur. */
  anim: BuyButtonStyle;
};

type Step = "form" | "waiting" | "redirect" | "failed";
type Errors = Partial<Record<"name" | "email" | "network" | "phone" | "otp", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BUYER_KEY = "boutiko:buyer";
const POLL_MS = 3000;
const GIVE_UP_MS = 5 * 60_000;

export function CheckoutForm({ storeSlug, basePath, defaultCountry, product, anim }: Props) {
  const router = useRouter();
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number; total: number; label: string } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const amount = promo ? promo.total : product.amount;
  const free = amount === 0;
  const total = formatMoney(amount, product.currency);

  async function applyPromo() {
    const code = promoInput.trim();
    if (!code || promoBusy) return;
    setPromoBusy(true);
    setPromoError(null);
    const res = await checkPromo(storeSlug, product.slug, code);
    setPromoBusy(false);
    if (res.ok) setPromo({ code: res.code, discount: res.discount, total: res.total, label: res.label });
    else setPromoError(res.error);
  }

  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState(payCountry(defaultCountry).code);
  const [network, setNetwork] = useState<string>("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  // Code Orange Money : seulement si SasPay a dû prendre le relais et l'a exigé (motif « otp_required »).
  const [needOtp, setNeedOtp] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [slow, setSlow] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const order = useRef<{ id: string; token: string } | null>(null);

  const c = payCountry(country);
  const isCard = network === CARD.code;
  const selected: PayNetwork | undefined = isCard ? CARD : c.networks.find((n) => n.code === network);

  // Coordonnées retenues pour un prochain achat (sur cet appareil uniquement).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BUYER_KEY) ?? "null") as { name?: string; email?: string; phone?: string; country?: string } | null;
      if (!saved) return;
      /* eslint-disable react-hooks/set-state-in-effect -- lecture unique au montage */
      if (saved.name) setName(saved.name);
      if (saved.email) setEmail(saved.email);
      if (saved.phone) setPhone(saved.phone);
      if (saved.country && PAY_COUNTRIES.some((p) => p.code === saved.country)) setCountry(saved.country);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Stockage indisponible : rien à reprendre.
    }
  }, []);

  const thankYou = () => {
    const o = order.current!;
    return `${basePath}/merci/${o.id}?t=${o.token}`;
  };

  // Attente de la validation sur le téléphone.
  useEffect(() => {
    if (step !== "waiting") return;
    const started = Date.now();
    let stopped = false;
    const slowTimer = setTimeout(() => setSlow(true), 75_000);

    async function tick() {
      if (stopped || !order.current) return;
      const res = await pollOrder(order.current.id, order.current.token);
      if (stopped) return;
      if (res.ok && res.status === "paid") {
        router.push(thankYou());
        return;
      }
      if (res.ok && res.status === "failed") {
        setFailure(res.failure);
        setStep("failed");
        return;
      }
      if (Date.now() - started > GIVE_UP_MS) {
        setGaveUp(true);
        return;
      }
      setTimeout(() => void tick(), POLL_MS);
    }
    const first = setTimeout(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearTimeout(slowTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function validate(): Errors {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = "Indiquez votre nom complet.";
    if (!EMAIL_RE.test(email.trim())) e.email = "Adresse e-mail invalide : votre produit y sera envoyé.";
    if (!free) {
      if (!network) e.network = "Choisissez votre moyen de paiement.";
      if (phone.replace(/\D/g, "").length < 8) e.phone = "Numéro de téléphone incomplet.";
      if (needOtp && PREPAY_OTP.has(network) && !/^\d{4,8}$/.test(otp)) e.otp = "Saisissez le code de paiement Orange Money.";
    }
    return e;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found = validate();
    setErrors(found);
    setBanner(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      localStorage.setItem(BUYER_KEY, JSON.stringify({ name: name.trim(), email: email.trim(), phone, country }));
    } catch {
      // Navigation privée : tant pis.
    }

    const initiateEventId = `ic_${crypto.randomUUID()}`;
    trackPixel(
      "InitiateCheckout",
      {
        content_ids: [product.id],
        content_type: "product",
        content_name: product.name,
        value: amount / 10 ** minorUnit(product.currency),
        currency: product.currency,
        num_items: 1,
      },
      initiateEventId,
    );

    const res = await startCheckout({
      storeSlug,
      productSlug: product.slug,
      name: name.trim(),
      email: email.trim(),
      phone,
      country,
      network: free ? "" : network,
      otp: needOtp && otp ? otp : undefined,
      promoCode: promo?.code,
      initiateEventId,
    });
    setBusy(false);

    if (!res.ok) {
      setBanner(res.error);
      return;
    }
    order.current = { id: res.orderId, token: res.token };
    if (res.status === "paid") {
      router.push(thankYou());
      return;
    }
    if (res.status === "failed") {
      if (res.failure?.code === "otp_required") setNeedOtp(true);
      setFailure(res.failure);
      setStep("failed");
      return;
    }
    if (res.redirectUrl) {
      setStep("redirect");
      window.location.assign(res.redirectUrl);
      return;
    }
    setSlow(false);
    setGaveUp(false);
    setStep("waiting");
  }

  /* ─── Attente ─────────────────────────────────────────────────────────── */
  if (step === "waiting" || step === "redirect") {
    return (
      <div className="flex flex-col items-center gap-5 rounded-panel border border-line-strong px-5 py-8 text-center motion-safe:animate-rise">
        <span className="relative flex size-20 items-center justify-center">
          <span aria-hidden className="absolute inset-0 rounded-full opacity-25 motion-safe:animate-ping" style={{ background: "var(--store)" }} />
          <span className="relative flex size-20 items-center justify-center rounded-full text-white" style={{ background: "var(--store)" }}>
            {step === "redirect" && isCard ? <CreditCard aria-hidden className="size-8" strokeWidth={1.8} /> : <Smartphone aria-hidden className="size-8" strokeWidth={1.8} />}
          </span>
        </span>

        {step === "redirect" ? (
          <div className="flex flex-col gap-1.5">
            <h2 className="text-xl font-bold">Redirection vers le paiement sécurisé</h2>
            <p className="text-sm text-ink-muted">Ne fermez pas cette page.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2" aria-live="polite">
            <h2 className="text-xl font-bold">Validez sur votre téléphone</h2>
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Une demande de paiement de <strong className="text-ink">{total}</strong> a été envoyée au{" "}
              <strong className="text-ink">
                +{c.dial} {phone}
              </strong>
              . Saisissez votre code secret {selected?.label} pour confirmer.
            </p>
          </div>
        )}

        {step === "waiting" ? (
          gaveUp ? (
            <p className="rounded-field bg-subtle px-4 py-3 text-sm text-ink-soft">
              Toujours en attente de votre opérateur. Si vous avez validé, vous recevrez un e-mail à <strong>{email}</strong> dès la
              confirmation.
            </p>
          ) : (
            <span className="flex items-center gap-2 text-sm font-medium text-ink-muted">
              <LoadingDots />
              En attente de votre validation
            </span>
          )
        ) : null}

        {step === "waiting" && slow ? (
          <div className="flex w-full flex-col gap-2 border-t border-line pt-4 text-left text-[13px] text-ink-muted">
            <p>Rien reçu ? Vérifiez que votre téléphone est allumé, avec du réseau, et que le numéro est le bon.</p>
            <button
              type="button"
              onClick={() => setStep("form")}
              className="pressable flex h-11 items-center justify-center gap-2 rounded-field border border-line-strong text-sm font-semibold text-ink hover:bg-sidebar"
            >
              <ArrowLeft aria-hidden className="size-4" />
              Changer de numéro ou de moyen de paiement
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  /* ─── Échec ───────────────────────────────────────────────────────────── */
  if (step === "failed") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-panel border border-line-strong px-5 py-8 text-center motion-safe:animate-rise" role="alert">
        <span className="flex size-16 items-center justify-center rounded-full bg-danger-bg text-danger">
          <CircleAlert aria-hidden className="size-8" strokeWidth={1.8} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl font-bold">Paiement non abouti</h2>
          {failure ? <span className="mx-auto w-fit rounded-full bg-danger-bg px-2.5 py-0.5 text-xs font-bold text-danger">{failure.label}</span> : null}
          <p className="text-[15px] leading-relaxed text-ink-soft">{failure?.advice ?? "Le paiement n'a pas abouti. Réessayez."}</p>
        </div>
        <p className="text-[13px] text-ink-muted">Aucun montant n&apos;a été débité.</p>
        <button
          type="button"
          onClick={() => {
            setFailure(null);
            setOtp("");
            setStep("form");
          }}
          className="pressable flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] text-base font-bold text-white hover:brightness-110"
          style={{ background: "var(--store)" }}
        >
          <RotateCcw aria-hidden className="size-5" strokeWidth={2.2} />
          Réessayer
        </button>
      </div>
    );
  }

  /* ─── Formulaire ──────────────────────────────────────────────────────── */
  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-[17px] font-bold">Vos informations</legend>
        <Field label="Nom complet" autoComplete="name" placeholder="Awa Sossou" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Field
          label="Adresse e-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="awa@exemple.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          hint="Votre produit et votre reçu y seront envoyés."
        />
      </fieldset>

      {!free ? (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-3 text-[17px] font-bold">Paiement</legend>

          <CountryPicker
            value={country}
            onChange={(code) => {
              setCountry(code);
              setNetwork("");
            }}
          />

          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Moyen de paiement">
            <span className="text-sm font-medium">Moyen de paiement</span>
            <div className="grid grid-cols-2 gap-2">
              {/* Carte bancaire masquée : aucun prestataire ne l'encaisse pour l'instant (voir CARD_ENABLED). */}
              {(CARD_ENABLED ? [...c.networks, CARD] : c.networks).map((n) => {
                const active = network === n.code;
                return (
                  <button
                    key={n.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setNetwork(n.code);
                      setErrors((x) => ({ ...x, network: undefined }));
                    }}
                    className={cn(
                      "pressable relative flex h-14 items-center gap-2.5 rounded-[12px] border bg-white px-3 text-left text-sm font-semibold transition-colors",
                      active ? "border-2 border-[var(--store)] px-[11px]" : "border-line-strong hover:border-[#c9c9cd]",
                      n.code === CARD.code && "col-span-2",
                    )}
                  >
                    <NetworkLogo network={n} />
                    <span className="min-w-0 flex-1 leading-tight">
                      {n.label}

                    </span>
                    {active ? (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full text-white" style={{ background: "var(--store)" }}>
                        <Check aria-hidden className="size-3.5" strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {errors.network ? <span className="text-[13px] text-danger">{errors.network}</span> : null}
          </div>

          <Field
            label={isCard ? "Téléphone" : `Numéro ${selected?.label ?? "Mobile Money"}`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder={c.code === "BJ" ? "01 97 00 00 00" : "07 00 00 00 00"}
            prefix={
              <span className="flex items-center gap-1.5">
                <Flag code={c.code} />+{c.dial}
              </span>
            }
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
            error={errors.phone}
            hint={isCard ? "Vous serez redirigé vers une page de paiement sécurisée." : "Vous confirmerez le paiement à l'étape suivante."}
          />

          {needOtp && PREPAY_OTP.has(network) ? (
            <div className="flex flex-col gap-1.5 rounded-card bg-subtle p-3">
              <span className="text-sm font-semibold">Code de paiement Orange Money</span>
              <span className="text-[13px] leading-snug text-ink-muted">
                Orange Money vous demande un code temporaire : générez-le depuis le menu Orange Money de votre téléphone (rubrique
                paiement marchand), puis saisissez-le ici.
              </span>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Code reçu"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                invalid={Boolean(errors.otp)}
                aria-label="Code de paiement Orange Money"
              />
              {errors.otp ? <span className="text-[13px] text-danger">{errors.otp}</span> : null}
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {/* Code promo */}
      {product.amount > 0 ? (
        <div className="flex flex-col gap-2">
          {promo ? (
            <div className="flex items-center justify-between gap-3 rounded-card border border-dashed border-[var(--store)] px-3 py-2.5 text-sm motion-safe:animate-fade-in">
              <span className="flex flex-col">
                <span className="font-semibold">
                  Code <span className="font-mono">{promo.code}</span> · {promo.label}
                </span>
                <span className="text-[13px] text-ink-muted">
                  <span className="line-through">{formatMoney(product.amount, product.currency)}</span> → <strong className="text-ink">{total}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPromo(null);
                  setPromoInput("");
                }}
                className="text-[13px] font-semibold text-ink-muted hover:text-ink"
              >
                Retirer
              </button>
            </div>
          ) : promoOpen ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-2">
                <Input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase().replace(/\s/g, ""))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void applyPromo();
                    }
                  }}
                  placeholder="CODE PROMO"
                  aria-label="Code promo"
                  autoCapitalize="characters"
                  spellCheck={false}
                  invalid={Boolean(promoError)}
                  className="font-mono tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => void applyPromo()}
                  disabled={promoBusy || !promoInput.trim()}
                  className="pressable h-11 shrink-0 rounded-field border border-line-strong bg-white px-4 text-sm font-semibold hover:bg-sidebar disabled:opacity-60"
                >
                  {promoBusy ? <LoadingDots /> : "Appliquer"}
                </button>
              </div>
              {promoError ? <span className="text-[13px] text-danger">{promoError}</span> : null}
            </div>
          ) : (
            <button type="button" onClick={() => setPromoOpen(true)} className="w-fit text-sm font-semibold text-[var(--store)] hover:underline">
              Vous avez un code promo ?
            </button>
          )}
        </div>
      ) : null}

      {banner ? (
        <div role="alert" className="flex items-start gap-2 rounded-field bg-danger-bg px-3 py-2.5 text-sm text-danger motion-safe:animate-fade-in">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} />
          {banner}
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <BuyButton
          type="submit"
          anim={anim}
          disabled={busy}
          hideArrow={busy}
          className="h-[56px]"
          icon={busy ? null : <Lock aria-hidden className="size-[18px]" strokeWidth={2.4} />}
        >
          {busy ? <LoadingDots /> : free ? "Recevoir gratuitement" : `Payer ${total}`}
        </BuyButton>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
          <Lock aria-hidden className="size-3" strokeWidth={2.4} />
          Paiement sécurisé. Accès envoyé par e-mail juste après.
        </p>
      </div>
    </form>
  );
}
