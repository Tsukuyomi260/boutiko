"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, CreditCard, Lock, RotateCcw, Smartphone } from "lucide-react";
import { pollOrder, startCheckout, type Failure } from "@/app/boutique/actions";
import { LoadingDots } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { formatMoney, minorUnit } from "@/lib/format";
import { CARD, PAY_COUNTRIES, payCountry, PREPAY_OTP, type PayNetwork } from "@/lib/payment-networks";
import { trackPixel } from "./meta-pixel";

type Props = {
  storeSlug: string;
  /** Préfixe des liens de la boutique (« » sur le sous-domaine). */
  basePath: string;
  defaultCountry: string | null;
  product: { id: string; slug: string; name: string; amount: number; currency: string };
};

type Step = "form" | "waiting" | "redirect" | "failed";
type Errors = Partial<Record<"name" | "email" | "network" | "phone" | "otp", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BUYER_KEY = "boutiko:buyer";
const POLL_MS = 3000;
const GIVE_UP_MS = 5 * 60_000;

export function CheckoutForm({ storeSlug, basePath, defaultCountry, product }: Props) {
  const router = useRouter();
  const free = product.amount === 0;
  const total = formatMoney(product.amount, product.currency);

  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState(payCountry(defaultCountry).code);
  const [network, setNetwork] = useState<string>("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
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
      if (PREPAY_OTP.has(network) && !/^\d{4,8}$/.test(otp)) e.otp = "Saisissez le code de paiement Orange Money.";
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
        value: product.amount / 10 ** minorUnit(product.currency),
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
      otp: otp || undefined,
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
            {step === "redirect" ? <CreditCard aria-hidden className="size-8" strokeWidth={1.8} /> : <Smartphone aria-hidden className="size-8" strokeWidth={1.8} />}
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

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Pays</span>
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                if (network !== CARD.code) setNetwork("");
              }}
              className="h-11 rounded-field border border-line-strong bg-white px-3 text-base focus:border-brand focus:outline-none"
            >
              {PAY_COUNTRIES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Moyen de paiement">
            <span className="text-sm font-medium">Moyen de paiement</span>
            <div className="grid grid-cols-2 gap-2">
              {[...c.networks, CARD].map((n) => {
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
                    {n.code === CARD.code ? (
                      <CreditCard aria-hidden className="size-5 shrink-0 text-ink-soft" strokeWidth={1.8} />
                    ) : (
                      <span aria-hidden className="size-3.5 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: n.color }} />
                    )}
                    <span className="min-w-0 flex-1 leading-tight">
                      {n.label}
                      {n.code === CARD.code ? <span className="block text-xs font-normal text-ink-muted">Visa, Mastercard</span> : null}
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
            prefix={`+${c.dial}`}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
            error={errors.phone}
            hint={isCard ? "Vous serez redirigé vers une page de paiement sécurisée." : "Vous recevrez une demande de validation sur ce numéro."}
          />

          {PREPAY_OTP.has(network) ? (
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

      {banner ? (
        <div role="alert" className="flex items-start gap-2 rounded-field bg-danger-bg px-3 py-2.5 text-sm text-danger motion-safe:animate-fade-in">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} />
          {banner}
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="pressable flex h-[56px] w-full items-center justify-center gap-2 rounded-[12px] text-base font-bold text-white transition-[filter] hover:brightness-110 disabled:opacity-90"
          style={{ background: "var(--store)" }}
        >
          {busy ? (
            <LoadingDots />
          ) : (
            <>
              <Lock aria-hidden className="size-[18px]" strokeWidth={2.4} />
              {free ? "Recevoir gratuitement" : `Payer ${total}`}
            </>
          )}
        </button>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
          <Lock aria-hidden className="size-3" strokeWidth={2.4} />
          Paiement sécurisé. Accès envoyé par e-mail juste après.
        </p>
      </div>
    </form>
  );
}
