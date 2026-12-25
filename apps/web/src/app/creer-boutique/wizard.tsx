"use client";

import { ArrowRight, Check, Plus, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PreviewButton } from "@/components/dashboard/phone-preview";
import { LinkCard } from "@/components/store/link-card";
import { LogoPicker } from "@/components/store/logo-picker";
import { StorePreview, StorePreviewPanel } from "@/components/store/store-preview";
import { Button, ButtonLink, type ButtonState } from "@/components/ui/button";
import { ColorSwatches } from "@/components/ui/color-swatches";
import { Field, SelectField } from "@/components/ui/field";
import { LogoMark } from "@/components/ui/logo";
import { TextArea } from "@/components/ui/textarea";
import { DoneTitle, StepBody, WIZARD_PANEL, WizardShell, type StepError } from "@/components/wizard";
import { callAction } from "@/lib/call-action";
import { COUNTRIES, CURRENCY_LABEL, findCountry, STORE_COLORS, STORE_DESCRIPTION_MAX } from "@/lib/countries";
import { storeUrl } from "@/lib/links";
import { cleanSlugInput, SLUG_MIN, slugError, slugFromName } from "@/lib/slug";
import { buttonColorOk, DEFAULT_BG } from "@/lib/theme";
import { useErrorFocus } from "@/lib/use-error-focus";
import { useSteps } from "@/lib/use-steps";
import { saveProfile, saveStore, saveStyle } from "./actions";
import type { AddressCheck } from "./adresse/route";
import { DONE_KEY, STEP_KEYS } from "./steps";

const STEPS = ["Vous", "Boutique", "Style"];
const HREFS = STEP_KEYS.map((key) => `?etape=${key}`);
const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site";
const DASHBOARD = "/dashboard";

export type WizardInitial = {
  storeId: string | null;
  email: string | null;
  fullName: string;
  country: string;
  name: string;
  slug: string | null;
  description: string;
  accentColor: string;
  logoUrl: string | null;
};

type Props = {
  initial: WizardInitial;
  /** Étape affichée à l'arrivée. */
  start: number;
  /** Boutique déjà terminée (page rechargée sur l'écran final). */
  finished: boolean;
};

/** Création de la boutique en 3 étapes, avec sa page d'accueil en direct à côté. */
export function StoreWizard({ initial, start, finished }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);

  const [done, setDone] = useState(finished);
  const [storeId, setStoreId] = useState(initial.storeId);
  const [fullName, setFullName] = useState(initial.fullName);
  const [country, setCountry] = useState(initial.country);
  const [name, setName] = useState(initial.name);
  /** Adresse choisie par le vendeur ; null : elle suit le nom de la boutique. */
  const [ownSlug, setOwnSlug] = useState(initial.slug);
  const [description, setDescription] = useState(initial.description);
  const [color, setColor] = useState(initial.accentColor);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl);
  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState<StepError>();
  const [state, setState] = useState<ButtonState>("idle");

  const { step, go } = useSteps({
    hrefs: HREFS,
    start,
    saved: storeId !== null,
    onChange: () => setError(undefined),
    exit: done ? () => router.replace(DASHBOARD) : undefined,
  });

  // Un tiret final n'est qu'une adresse en cours de frappe.
  const wanted = ownSlug === null ? slugFromName(name, country) : ownSlug.replace(/-+$/, "");
  const { check, recheck } = useAddressCheck(wanted, country, step === 2);
  /** Le nom donne une adresse déjà prise : on met tout de suite celle qui est libre. */
  const replacement = ownSlug === null ? check?.suggestion : undefined;
  const slug = replacement ?? wanted;
  const slugProblem = replacement ? undefined : check?.problem;

  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  /** Enregistre la saisie et retire le message d'erreur devenu faux. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setError(undefined);
    };

  useErrorFocus(form, error);

  /** Lance un enregistrement ; renvoie sa réponse s'il a réussi, sinon affiche l'erreur. */
  async function run<T extends { ok: true }>(action: Promise<T | { ok: false; error: string; field?: string }>): Promise<T | null> {
    setState("loading");
    const res = await callAction(action);
    if (res.ok) return res;
    setState("idle");
    setError({ message: res.error, field: res.field });
    return null;
  }

  async function saveYou() {
    if (fullName.trim().length < 2) return setError({ message: "Entrez votre nom, par exemple Awa Koné.", field: "fullName" });
    if (!(await run(saveProfile({ fullName })))) return;
    setState("idle");
    go(2);
  }

  async function saveInfos() {
    if (name.trim().length < 2) return setError({ message: "Donnez un nom à votre boutique.", field: "name" });
    const problem = slug ? (slugError(slug) ?? slugProblem) : "Choisissez l'adresse de votre boutique.";
    if (problem) return setError({ message: problem, field: "slug" });
    const saved = await run(saveStore({ name, slug, country, description }));
    if (!saved) return recheck();
    setStoreId(saved.storeId);
    // L'adresse est réservée : changer le nom ne la change plus.
    setOwnSlug(slug);
    setState("idle");
    go(3);
  }

  async function saveLook() {
    if (uploading) return setError({ message: "Patientez\u00a0: le logo est en cours d'envoi." });
    if (!(await run(saveStyle({ logoUrl, accentColor: color })))) return;
    setState("success");
    // Laisse la coche se dessiner avant l'écran final.
    setTimeout(() => {
      setDone(true);
      window.history.replaceState(null, "", `?etape=${DONE_KEY}`);
      window.scrollTo({ top: 0 });
    }, 650);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (state !== "idle") return;
    setError(undefined);
    void [saveYou, saveInfos, saveLook][step - 1]();
  }

  const lead = <LogoMark size={40} />;
  const preview = {
    store: { name: name.trim() || "Votre boutique", description: description.trim() || null, logoUrl, accentColor: color, bgColor: DEFAULT_BG },
  };

  if (done) {
    return (
      <WizardShell lead={lead} title="Boutique créée" preview={<StorePreviewPanel {...preview} note="Ce que vos clients voient." className={WIZARD_PANEL} />}>
        <div className="flex flex-col gap-6">
          <DoneTitle title="Votre boutique est prête" subtitle="Ajoutez un premier produit, puis partagez votre lien." />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <ButtonLink href="/dashboard/produits/nouveau" size="lg">
              <Plus aria-hidden className="turn" strokeWidth={2.4} />
              Ajouter un produit
            </ButtonLink>
            <ButtonLink href={DASHBOARD} variant="ghost" size="lg">
              Aller au tableau de bord
            </ButtonLink>
          </div>
          <LinkCard icon={Store} title="Lien de votre boutique" description="Pour votre bio, vos statuts et vos publications." url={storeUrl(slug)} shareText={`Découvrez ma boutique ${name.trim()} 👉`} />
        </div>
      </WizardShell>
    );
  }

  return (
    <>
      <form ref={form} onSubmit={onSubmit} noValidate>
        <WizardShell
          lead={lead}
          title="Créer ma boutique"
          steps={{ names: STEPS, current: step, onGo: go, locked: state !== "idle" }}
          next={(className) => (
            <Button type="submit" className={className} state={state}>
              {step === STEPS.length ? (
                "Terminer"
              ) : (
                <>
                  Continuer
                  <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
                </>
              )}
            </Button>
          )}
          aside={
            step > 1 ? (
              <PreviewButton className="lg:hidden">
                <StorePreview {...preview} />
              </PreviewButton>
            ) : null
          }
          preview={<StorePreviewPanel {...preview} note="Il change pendant que vous écrivez." className={WIZARD_PANEL} />}
        >
          {step === 1 ? (
            <StepBody title="Bienvenue sur Boutiko" subtitle="Trois étapes, et votre boutique est en ligne." error={error}>
              <Field
                label="Votre nom"
                name="fullName"
                autoComplete="name"
                placeholder="Awa Koné"
                value={fullName}
                onChange={(e) => edit(setFullName)(e.target.value)}
                hint="Vos clients ne le voient pas."
                error={fieldError("fullName")}
                maxLength={80}
              />
              <SelectField label="Votre pays" name="country" value={country} onChange={(e) => edit(setCountry)(e.target.value)} hint={currencyHint(country)}>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
              {initial.email ? (
                <p className="text-sm text-pretty text-ink-muted">
                  Connecté avec <span className="font-medium wrap-anywhere text-ink-soft">{initial.email}</span>.{" "}
                  <button type="submit" form="changer-de-compte" className="font-semibold text-brand-2 underline underline-offset-3">
                    Changer de compte
                  </button>
                </p>
              ) : null}
            </StepBody>
          ) : null}

          {step === 2 ? (
            <StepBody title="Votre boutique" subtitle="Le nom et la présentation pourront changer, pas l'adresse." error={error}>
              <Field
                label="Nom de la boutique"
                name="storeName"
                autoComplete="organization"
                placeholder="Studio Awa"
                value={name}
                onChange={(e) => edit(setName)(e.target.value)}
                error={fieldError("name")}
                maxLength={80}
              />
              <div className="flex flex-col items-start gap-2">
                <Field
                  label="Son adresse"
                  name="slug"
                  className="w-full"
                  placeholder="studio-awa"
                  suffix={`.${ROOT_DOMAIN}`}
                  value={ownSlug ?? slug}
                  onChange={(e) => edit(setOwnSlug)(cleanSlugInput(e.target.value))}
                  hint={<AddressHint slug={wanted} check={check} replaced={Boolean(replacement)} />}
                  error={replacement ? undefined : (fieldError("slug") ?? slugProblem)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  inputMode="url"
                />
                {slugProblem && check?.suggestion ? (
                  <Button variant="soft" size="sm" className="max-w-full" onClick={() => edit(setOwnSlug)(check.suggestion!)}>
                    <span className="truncate">Prendre {check.suggestion}</span>
                  </Button>
                ) : null}
              </div>
              <TextArea
                label="Présentation"
                optional
                placeholder="Ebooks et formations pour apprendre la couture à la maison, même en partant de zéro."
                value={description}
                onChange={edit(setDescription)}
                max={STORE_DESCRIPTION_MAX}
                rows={3}
                error={fieldError("description")}
              />
            </StepBody>
          ) : null}

          {step === 3 && storeId ? (
            <StepBody title="Donnez-lui votre style" subtitle="Facultatif&nbsp;: vous pourrez tout changer plus tard." error={error}>
              <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">Logo</h2>
                <LogoPicker storeId={storeId} name={name} color={color} value={logoUrl} onChange={edit(setLogoUrl)} onBusy={edit(setUploading)} />
              </div>
              <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">Couleur</h2>
                <ColorSwatches
                  label="Couleur de la boutique"
                  options={STORE_COLORS}
                  value={color}
                  onChange={edit(setColor)}
                  accept={buttonColorOk}
                  refusal="Trop claire&nbsp;: le texte blanc des boutons serait illisible."
                  hint="Pour le bandeau, les boutons et les icônes."
                />
              </div>
            </StepBody>
          ) : null}
        </WizardShell>
      </form>
      <form id="changer-de-compte" action="/auth/deconnexion" method="post" />
    </>
  );
}

function currencyHint(country: string) {
  const currency = findCountry(country)?.currency ?? "";
  return `Vos prix seront en ${CURRENCY_LABEL[currency] ?? currency}.`;
}

/** Réponse du serveur ; vide si le réseau n'a pas permis de l'avoir. */
type Check = Partial<AddressCheck>;

/** L'adresse est-elle libre ? Demandé quand la frappe s'arrête ; `check` vaut null en attendant la réponse. */
function useAddressCheck(slug: string, country: string, active: boolean) {
  const [answer, setAnswer] = useState<Check & { slug: string }>();
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!active || slug.length < SLUG_MIN) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/creer-boutique/adresse?${new URLSearchParams({ slug, pays: country })}`, { signal: abort.signal });
        setAnswer({ slug, ...(res.ok ? ((await res.json()) as AddressCheck) : null) });
      } catch {
        // Réseau coupé : pas d'avis, l'enregistrement tranchera.
        if (!abort.signal.aborted) setAnswer({ slug });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [slug, country, active, round]);

  return { check: answer?.slug === slug ? answer : null, recheck: () => setRound((r) => r + 1) };
}

function AddressHint({ slug, check, replaced }: { slug: string; check: Check | null; replaced: boolean }) {
  if (replaced || check?.free)
    return (
      <span className="flex items-start gap-1.5 font-medium text-success">
        <Check aria-hidden className="mt-[3px] size-3.5 shrink-0" strokeWidth={3} />
        {replaced ? `«\u00a0${slug}\u00a0» est déjà prise\u00a0: celle-ci est libre.` : "Disponible"}
      </span>
    );
  if (slug.length >= SLUG_MIN && !check) return "Vérification…";
  return "Lettres sans accents, chiffres et tirets.";
}
