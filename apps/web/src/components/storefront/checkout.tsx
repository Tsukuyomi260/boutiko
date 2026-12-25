"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, CircleAlert, ExternalLink, Lock, RotateCcw, ShieldCheck, Store, Zap } from "lucide-react";
import { startCheckout, type Failure } from "@/app/boutique/actions";
import { Button, buttonClasses, iconButtonClasses, LoadingDots } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { BuyButtonStyle } from "@/lib/buy-button";
import { buyerCountry } from "@/lib/buyer-country";
import { cn } from "@/lib/cn";
import { formatMoney, minorUnit } from "@/lib/format";
import { CARD, CARD_ENABLED, findNetwork, PAY_COUNTRIES, payCountry, PREPAY_OTP } from "@/lib/payment-networks";
import { localPhone, phoneHelp, withDial } from "@/lib/phone";
import { useErrorFocus } from "@/lib/use-error-focus";
import { BuyButton } from "./buy-button";
import { CheckoutSummary, usePromo, type CheckoutProduct } from "./checkout-summary";
import { CountryPicker } from "./country-picker";
import { trackPixel } from "./meta-pixel";
import { NetworkPicker } from "./network-picker";
import { PhonePrompt, StatusIcon, StatusPanel, StatusText, StatusWaiting } from "./payment-status";
import { PhoneField } from "./phone-field";
import { rememberCheckout } from "./retry-payment";
import { usePaymentWatch, type OrderRef } from "./use-payment-watch";

type CheckoutProps = {
  store: { slug: string; name: string; buyButtonStyle: BuyButtonStyle };
  product: CheckoutProduct;
  /** Préfixe des liens de la boutique (« » sur le sous-domaine). */
  basePath: string;
  /** Pays proposé quand on ne connaît pas celui de l'acheteur. */
  storeCountry: string | null;
};

/** Pays et opérateur restent vides tant que l'acheteur n'a rien choisi : on lui en propose. */
type Buyer = { name: string; email: string; country: string; network: string; phone: string };
const NEW_BUYER: Buyer = { name: "", email: "", country: "", network: "", phone: "" };
type Errors = Partial<Record<"name" | "email" | "network" | "phone" | "otp", string>>;
/** waiting : demande sur le téléphone · redirect : page de paiement externe · paid : ouverture de l'achat. */
type Step = "form" | "waiting" | "redirect" | "paid" | "failed";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NO_NETWORK = "Pas de connexion. Vérifiez votre réseau, puis réessayez.";

/** Coordonnées gardées sur cet appareil, pour un prochain achat. */
const BUYER_KEY = "boutiko:buyer";
/** Paiement en attente : retrouvé si le téléphone recharge la page pendant la validation. */
const pendingKey = (productId: string) => `boutiko:paiement:${productId}`;
const PENDING_MS = 10 * 60_000;
const keepPending = (productId: string, order: OrderRef, asked: number) => write(() => sessionStorage, pendingKey(productId), { ...order, asked, at: Date.now() });

/** Un seul opérateur dans le pays : inutile de le faire choisir. */
const onlyNetwork = (country: string) => {
  const { networks } = payCountry(country);
  return networks.length === 1 ? networks[0].code : "";
};

const noUpdates = () => () => {};

export function Checkout({ store, product, basePath, storeCountry }: CheckoutProps) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<Step>("form");
  const [typed, setBuyer] = useState(NEW_BUYER);
  // La page est la même pour tous : le pays de la connexion n'est connu qu'une fois affichée.
  const here = useSyncExternalStore(noUpdates, buyerCountry, () => null);
  const country = typed.country || payCountry(here ?? storeCountry).code;
  const buyer: Buyer = { ...typed, country, network: typed.network || onlyNetwork(country) };
  const [otp, setOtp] = useState("");
  /** Code Orange Money : demandé seulement si le prestataire l'a exigé (motif « otp_required »). */
  const [needOtp, setNeedOtp] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<OrderRef | null>(null);
  /** Montant demandé par le paiement en cours (remise comprise). */
  const [asked, setAsked] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [payUrl, setPayUrl] = useState("");
  const promo = usePromo(store.slug, product.slug);

  const price = product.promo ?? product.base;
  const total = step === "form" ? (promo.applied?.total ?? price) : asked;
  const free = total === 0;
  const amount = formatMoney(total, product.currency);
  const network = findNetwork(buyer.network);
  /** Comment obtenir le code Orange Money, quand l'opérateur choisi en demande un. */
  const otpHelp = PREPAY_OTP[buyer.network]?.(total / 10 ** minorUnit(product.currency));
  const askOtp = needOtp && otpHelp !== undefined;
  const hasErrors = Object.keys(errors).length > 0;
  useErrorFocus(root, hasErrors ? errors : (banner ?? promo.error));

  /** La correction efface le message du champ. */
  function clearErrors(fields: string[]) {
    setBanner(null);
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([field]) => !fields.includes(field))));
  }

  function edit(patch: Partial<Buyer>) {
    setBuyer((b) => ({ ...b, ...patch }));
    clearErrors(Object.keys(patch));
  }

  /* ─── Mémoire de l'appareil ─── */

  const restored = useRef(false);
  useEffect(() => {
    // Next garde cette page en mémoire et rejoue l'effet au retour : une seule lecture suffit.
    if (restored.current) return;
    restored.current = true;
    const saved = read<Partial<Buyer>>(() => localStorage, BUYER_KEY);
    const known = PAY_COUNTRIES.find((c) => c.code === saved?.country);
    /* eslint-disable react-hooks/set-state-in-effect -- lecture unique au montage */
    if (saved)
      setBuyer((b) => ({
        name: saved.name || b.name,
        email: saved.email || b.email,
        phone: saved.phone || b.phone,
        country: known?.code ?? b.country,
        network: known?.networks.find((n) => n.code === saved.network)?.code ?? b.network,
      }));
    const pending = read<OrderRef & { at: number; asked: number }>(() => sessionStorage, pendingKey(product.id));
    if (pending && Date.now() - pending.at < PENDING_MS) {
      setOrder({ id: pending.id, token: pending.token });
      setAsked(pending.asked);
      setStep("waiting");
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [product.id]);

  const forgetPending = () => write(() => sessionStorage, pendingKey(product.id), null);

  /* ─── Paiement ─── */

  const paid = useRef(false);
  function openPurchase({ id, token }: OrderRef) {
    paid.current = true;
    forgetPending();
    setStep("paid");
    // `replace` : le bouton retour ne ramène pas l'acheteur sur un paiement déjà fait.
    router.replace(`${basePath}/merci/${id}?t=${token}`);
  }
  // Achat ouvert : si l'acheteur revient ici plus tard, il retrouve un formulaire neuf.
  useLayoutEffect(
    () => () => {
      if (!paid.current) return;
      paid.current = false;
      setStep("form");
      setOrder(null);
    },
    [],
  );

  function fail(reason: Failure | null) {
    forgetPending();
    if (reason?.code.startsWith("otp_")) setNeedOtp(true);
    setFailure(reason);
    setStep("failed");
  }

  const { phase, askAgain } = usePaymentWatch(step === "waiting" ? order : null, (result) => {
    if (result.status === "paid" && order) openPurchase(order);
    else fail(result.failure);
  });

  function check(isFree: boolean): Errors {
    const found: Errors = {};
    if (buyer.name.trim().length < 2) found.name = "Indiquez votre nom complet.";
    if (!EMAIL_RE.test(buyer.email.trim())) found.email = "Vérifiez votre adresse e-mail.";
    if (isFree) return found;
    if (!buyer.network) found.network = "Choisissez votre opérateur.";
    if (!localPhone(buyer.phone, buyer.country)) found.phone = phoneHelp(buyer.country);
    if (askOtp && !/^\d{4,8}$/.test(otp)) found.otp = "Saisissez le code Orange Money.";
    return found;
  }

  function backToForm(message: string | null = null) {
    setBanner(message);
    setStep("form");
  }

  async function pay() {
    if (busy) return;
    setBanner(null);
    // Code saisi mais pas encore appliqué : on l'applique, ou on s'arrête s'il est refusé.
    let applied = promo.applied;
    if (!applied && promo.input) {
      setBusy(true);
      applied = await promo.apply();
      setBusy(false);
      if (!applied) return;
    }
    const due = applied?.total ?? price;
    const found = check(due === 0);
    setErrors(found);
    if (Object.keys(found).length > 0) return setStep("form");

    setBusy(true);
    write(() => localStorage, BUYER_KEY, { ...buyer, name: buyer.name.trim(), email: buyer.email.trim() });

    const initiateEventId = `ic_${crypto.randomUUID()}`;
    trackPixel(
      "InitiateCheckout",
      {
        content_ids: [product.id],
        content_type: "product",
        content_name: product.name,
        value: due / 10 ** minorUnit(product.currency),
        currency: product.currency,
        num_items: 1,
      },
      initiateEventId,
    );

    const res = await startCheckout({
      storeSlug: store.slug,
      productSlug: product.slug,
      name: buyer.name.trim(),
      email: buyer.email.trim(),
      phone: localPhone(buyer.phone, buyer.country) ?? buyer.phone,
      country: buyer.country,
      network: due === 0 ? "" : buyer.network,
      otp: askOtp ? otp : undefined,
      promoCode: applied?.code,
      initiateEventId,
    }).catch(() => null);
    setBusy(false);
    if (!res) return backToForm(NO_NETWORK);
    if (!res.ok) return backToForm(res.error);

    const created = { id: res.orderId, token: res.token };
    setOrder(created);
    setAsked(due);
    if (res.status === "paid") return openPurchase(created);
    if (res.status === "failed") return fail(res.failure);
    if (res.redirectUrl) {
      rememberCheckout(created.id, `${basePath}/payer/${product.slug}`);
      setPayUrl(res.redirectUrl);
      setStep("redirect");
      window.location.assign(res.redirectUrl);
      return;
    }
    keepPending(product.id, created, due);
    setStep("waiting");
  }

  // Retour arrière depuis la page de paiement externe : le navigateur réaffiche cette page telle quelle.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setStep((s) => (s === "redirect" ? "form" : s));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /** L'acheteur veut changer de numéro ou d'opérateur : retour au formulaire, sur le champ à corriger. */
  const toField = useRef<string | null>(null);
  function change() {
    toField.current =
      failure?.code === "unavailable" ? `[type=radio][value="${buyer.network}"]` : needOtp ? "[autocomplete=one-time-code]" : "[type=tel]";
    forgetPending();
    setOrder(null);
    setFailure(null);
    setOtp("");
    setStep("form");
  }

  // Changement d'étape : on remonte en haut, et le lecteur d'écran lit la suite.
  useEffect(() => {
    if (step !== "form") {
      window.scrollTo({ top: 0 });
      panel.current?.focus({ preventScroll: true });
    } else if (toField.current) {
      const field = root.current?.querySelector<HTMLInputElement>(toField.current);
      toField.current = null;
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center" });
    }
  }, [step]);

  /* ─── Affichage ─── */

  const column = "lg:col-start-1 lg:row-start-1 lg:row-span-2";

  return (
    <div className="mx-auto w-full max-w-[1128px] px-3.5 sm:px-6">
      <div className="flex h-14 items-center gap-3 lg:h-[72px]">
        <Link href={`${basePath}/p/${product.slug}`} aria-label="Voir le produit" title="Voir le produit" className={iconButtonClasses("size-11")}>
          <ArrowLeft aria-hidden strokeWidth={2} />
        </Link>
        <h1 className="text-[25px] leading-tight font-bold tracking-[-0.035em] lg:text-[29px]">{free ? "Recevoir le produit" : "Paiement"}</h1>
      </div>

      <div ref={root} className="grid grid-cols-1 items-start gap-6 pt-2 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-5 lg:pt-1">
        <CheckoutSummary product={product} total={total} promo={promo} locked={step !== "form" || busy} className={cn("lg:col-start-2 lg:row-start-1", step !== "form" && "max-lg:hidden")} />

        {step === "form" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void pay();
            }}
            noValidate
            className={cn("flex flex-col gap-7 lg:rounded-panel lg:border lg:border-line-strong lg:bg-white lg:p-7", column)}
          >
            <Part title="Vos coordonnées">
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <Field label="Nom complet" autoComplete="name" placeholder="Awa Sossou" value={buyer.name} onChange={(e) => edit({ name: e.target.value })} error={errors.name} />
                <Field
                  label="Adresse e-mail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="awa@exemple.com"
                  value={buyer.email}
                  onChange={(e) => edit({ email: e.target.value })}
                  error={errors.email}
                  hint="Pour retrouver votre achat plus tard."
                />
              </div>
            </Part>

            {free ? null : (
              <Part title="Moyen de paiement">
                <CountryPicker value={buyer.country} onChange={(code) => edit({ country: code, network: "" })} />
                <NetworkPicker
                  label="Opérateur"
                  // Carte bancaire masquée : aucun prestataire ne l'encaisse pour l'instant (voir CARD_ENABLED).
                  networks={CARD_ENABLED ? [...payCountry(buyer.country).networks, CARD] : payCountry(buyer.country).networks}
                  value={buyer.network}
                  onChange={(code) => edit({ network: code })}
                  error={errors.network}
                />
                <PhoneField
                  label={network && network !== CARD ? `Numéro ${network.label}` : "Numéro Mobile Money"}
                  country={buyer.country}
                  value={buyer.phone}
                  onChange={(phone) => edit({ phone })}
                  error={errors.phone}
                  hint="Rien n'est débité avant votre validation."
                />
                {askOtp ? (
                  <Field
                    label="Code Orange Money"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 8));
                      clearErrors(["otp"]);
                    }}
                    error={errors.otp}
                    hint={otpHelp}
                    className="motion-safe:animate-fade-in"
                  />
                ) : null}
              </Part>
            )}

            <div className="flex flex-col gap-3.5">
              {banner ? <FormAlert>{banner}</FormAlert> : null}
              <BuyButton type="submit" anim={store.buyButtonStyle} disabled={busy} hideArrow={busy}>
                {busy ? (
                  <>
                    <LoadingDots />
                    <span className="sr-only">Envoi en cours</span>
                  </>
                ) : free ? (
                  "Recevoir gratuitement"
                ) : (
                  `Payer ${amount}`
                )}
              </BuyButton>
              <p className="flex items-center justify-center gap-1.5 text-center text-[13.5px] text-ink-muted">
                <Lock aria-hidden className="size-3.5 shrink-0" strokeWidth={2.2} />
                {free ? "Sans paiement et sans inscription." : "Paiement sécurisé par Mobile Money."}
              </p>
            </div>
          </form>
        ) : (
          <div ref={panel} tabIndex={-1} className={cn("outline-none", column)}>
            {step === "waiting" ? (
              <Waiting
                visual={otpHelp ? <StatusIcon icon={Lock} /> : network ? <PhonePrompt network={network} total={amount} /> : null}
                amount={amount}
                phone={withDial(localPhone(buyer.phone, buyer.country) ?? buyer.phone, buyer.country)}
                operator={network?.label ?? "Mobile Money"}
                byCode={otpHelp !== undefined}
                phase={phase}
                onAskAgain={askAgain}
                onChange={change}
              />
            ) : step === "redirect" ? (
              <StatusPanel
                visual={<StatusIcon icon={Lock} />}
                title="Ouverture de la page de paiement"
                actions={
                  <a href={payUrl} className={buttonClasses({ size: "lg" })}>
                    Continuer
                    <ExternalLink aria-hidden strokeWidth={2.2} />
                  </a>
                }
              >
                <StatusText>Sur la page suivante, vérifiez votre numéro, puis validez le paiement de {amount}.</StatusText>
                <StatusWaiting>Un instant</StatusWaiting>
              </StatusPanel>
            ) : step === "paid" ? (
              <StatusPanel visual={<StatusIcon tone="success" />} title={free ? "C'est prêt\u00a0!" : "Paiement reçu\u00a0!"}>
                <StatusWaiting>Ouverture de votre achat</StatusWaiting>
              </StatusPanel>
            ) : (
              <Failed failure={failure} otpHelp={otpHelp} byCode={askOtp} busy={busy} onRetry={() => void pay()} onChange={change} />
            )}
          </div>
        )}

        <ul className={cn("flex flex-col gap-3 px-1.5 text-[14.5px] text-ink-soft lg:col-start-2 lg:row-start-2 lg:px-6", step !== "form" && "max-lg:hidden")}>
          {free ? null : <Point icon={ShieldCheck}>Vous validez avec votre code secret, sur votre téléphone.</Point>}
          <Point icon={Zap}>
            {product.type === "service" ? "Instructions du vendeur" : "Accès"} juste après{free ? "" : " le paiement"}.
          </Point>
          <Point icon={Store}>Vendu par {store.name}.</Point>
        </ul>
      </div>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-[18px]">
      <legend className="mb-4 text-lg font-semibold tracking-[-0.025em]">{title}</legend>
      {children}
    </fieldset>
  );
}

function Point({ icon: Icon, children }: { icon: typeof Zap; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 leading-snug">
      <Icon aria-hidden className="mt-px size-[18px] shrink-0 text-brand" strokeWidth={2} />
      <span>{children}</span>
    </li>
  );
}

type WaitingProps = {
  visual: ReactNode;
  amount: string;
  phone: string;
  operator: string;
  /** Payé avec un code créé avant (Orange Côte d'Ivoire, Burkina) : rien n'arrive sur le téléphone. */
  byCode: boolean;
  phase: ReturnType<typeof usePaymentWatch>["phase"];
  onAskAgain: () => void;
  onChange: () => void;
};

/** Demande envoyée : l'acheteur valide sur son téléphone, la page suit toute seule. */
function Waiting({ visual, amount, phone, operator, byCode, phase, onAskAgain, onChange }: WaitingProps) {
  const stopped = phase === "stopped";
  return (
    <StatusPanel
      visual={visual}
      title={byCode ? "Vérification du code" : "Validez sur votre téléphone"}
      actions={
        // Code envoyé : l'argent peut déjà partir, on ne propose pas tout de suite de payer autrement.
        byCode && phase === "waiting" ? undefined : (
          <>
            {stopped ? (
              <Button size="lg" onClick={onAskAgain}>
                <RotateCcw aria-hidden strokeWidth={2.2} />
                Vérifier à nouveau
              </Button>
            ) : null}
            <Button variant="secondary" size="lg" onClick={onChange}>
              Changer de numéro ou d&apos;opérateur
            </Button>
          </>
        )
      }
    >
      {byCode ? (
        <StatusText>
          {operator} vérifie votre code pour le paiement de <strong className="font-semibold text-ink">{amount}</strong>. Vous n&apos;avez rien d&apos;autre à faire.
        </StatusText>
      ) : (
        <StatusText>
          Une demande de <strong className="font-semibold text-ink">{amount}</strong> arrive au <strong className="font-semibold whitespace-nowrap text-ink">{phone}</strong>. Tapez votre code secret {operator} pour confirmer.
        </StatusText>
      )}
      {stopped ? (
        <p role="status" className="mt-2 rounded-field bg-warning-bg px-4 py-3 text-[14.5px] font-medium text-pretty text-warning">
          Votre opérateur n&apos;a pas encore répondu.
        </p>
      ) : (
        <StatusWaiting>{byCode ? "Paiement en cours" : "En attente de votre validation"}</StatusWaiting>
      )}
      {phase === "waiting" || byCode ? null : (
        <p className="mt-1 text-[14.5px] text-pretty text-ink-muted motion-safe:animate-fade-in">
          Rien reçu&nbsp;? Vérifiez que ce téléphone est allumé, avec du réseau et assez d&apos;argent.
        </p>
      )}
    </StatusPanel>
  );
}

/** Ce qui s'est passé, dit à l'acheteur (les libellés de l'API sont écrits pour le vendeur). */
const FAILURE_TITLES: Record<string, string> = {
  insufficient_funds: "Solde insuffisant",
  cancelled: "Paiement annulé",
  timeout: "Demande expirée",
  declined: "Paiement refusé",
  invalid_number: "Numéro incorrect",
  limit_exceeded: "Plafond atteint",
  technical: "L'opérateur ne répond pas",
  unavailable: "Opérateur indisponible",
  otp_required: "Il faut un code Orange Money",
  otp_invalid: "Code refusé",
};
/** À corriger dans le formulaire : renvoyer la même demande échouerait encore. */
const CHANGE_LABELS: Record<string, string> = {
  invalid_number: "Corriger le numéro",
  unavailable: "Changer d'opérateur",
  otp_required: "Saisir le code",
  otp_invalid: "Saisir un nouveau code",
};

type FailedProps = { failure: Failure | null; otpHelp?: string; byCode: boolean; busy: boolean; onRetry: () => void; onChange: () => void };

function Failed({ failure, otpHelp, byCode, busy, onRetry, onChange }: FailedProps) {
  const code = failure?.code ?? "";
  // Payé avec un code Orange Money : on en redemande un à chaque essai, au lieu de renvoyer l'ancien.
  const changeLabel = CHANGE_LABELS[code] ?? (byCode ? CHANGE_LABELS.otp_invalid : undefined);
  return (
    <StatusPanel
      visual={<StatusIcon icon={CircleAlert} tone="danger" />}
      title={FAILURE_TITLES[code] ?? "Paiement non abouti"}
      actions={
        changeLabel ? (
          <Button size="lg" onClick={onChange}>
            {changeLabel}
          </Button>
        ) : (
          <>
            <Button size="lg" state={busy ? "loading" : "idle"} onClick={onRetry}>
              <RotateCcw aria-hidden strokeWidth={2.2} />
              Réessayer
            </Button>
            <Button variant="secondary" size="lg" disabled={busy} onClick={onChange}>
              Changer de numéro ou d&apos;opérateur
            </Button>
          </>
        )
      }
    >
      <StatusText>{(code.startsWith("otp_") && otpHelp) || (failure?.advice ?? "Le paiement n'a pas abouti. Réessayez.")}</StatusText>
      <p className="text-[14.5px] text-ink-muted">Aucun montant n&apos;a été débité.</p>
    </StatusPanel>
  );
}

/* ─── Mémoire du navigateur (absente en navigation privée stricte) ─── */

function read<T>(storage: () => Storage, key: string): T | null {
  try {
    return JSON.parse(storage().getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(value));
  } catch {
    // Rien à garder : le paiement marche quand même.
  }
}
