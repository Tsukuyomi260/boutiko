"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, ImagePlus, Loader2, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { StoreAvatar } from "@/components/store/store-avatar";
import { cn } from "@/lib/cn";
import {
  COUNTRIES,
  CURRENCY_LABEL,
  findCountry,
  STORE_COLORS,
  STORE_DESCRIPTION_MAX,
} from "@/lib/countries";
import { squareImage } from "@/lib/image";
import { cleanSlugInput, slugError, slugify, storeHost } from "@/lib/slug";
import { createClient } from "@/lib/supabase/client";
import { checkSlug, saveAppearance, saveDescription, saveProfile, saveStore, type SlugStatus } from "./actions";

export type WizardStep = 1 | 2 | 3 | 4 | "done";

export type WizardInitial = {
  storeId: string | null;
  fullName: string;
  country: string;
  name: string;
  slug: string;
  accentColor: string;
  logoUrl: string | null;
  description: string;
};

const TOTAL = 4;
const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site";

type Remote = { slug: string; status: SlugStatus; message?: string };
type FormError = { message: string; field?: string };

export function StoreWizard({ initial, initialStep }: { initial: WizardInitial; initialStep: WizardStep }) {
  const [step, setStep] = useState<WizardStep>(initialStep);
  const [storeId, setStoreId] = useState(initial.storeId);
  const [fullName, setFullName] = useState(initial.fullName);
  const [country, setCountry] = useState(initial.country);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  // Adresse saisie à la main : on arrête de la recalculer à partir du nom.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const [editingSlug, setEditingSlug] = useState(false);
  const [remote, setRemote] = useState<Remote | null>(null);
  const [color, setColor] = useState(initial.accentColor);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string>();
  const [description, setDescription] = useState(initial.description);
  const [error, setError] = useState<FormError>();
  const [pending, setPending] = useState(false);

  // Statut de l'adresse : règles locales d'abord, puis réponse du serveur.
  const localSlugError = slug ? slugError(slug) : null;
  const slugStatus: SlugStatus | "checking" | "empty" = !slug
    ? "empty"
    : localSlugError
      ? "invalid"
      : remote?.slug === slug
        ? remote.status
        : "checking";
  const slugMessage = localSlugError ?? (remote?.slug === slug ? remote.message : undefined);

  useEffect(() => {
    if (step !== 2 || !slug || slugError(slug)) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await checkSlug(slug);
      if (cancelled) return;
      setRemote(
        res.ok ? { slug, ...res.data } : { slug, status: "invalid", message: res.error },
      );
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [slug, step]);

  function go(next: WizardStep) {
    setError(undefined);
    setStep(next);
    // Garde l'étape dans l'adresse (rechargement) sans aller-retour serveur.
    const url = next === 1 || next === 2 ? "/creer-boutique" : `/creer-boutique?etape=${next === "done" ? "fin" : next}`;
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(undefined);

    if (step === 1) {
      if (fullName.trim().length < 2) {
        setError({ message: "Entrez votre nom, par exemple Awa Koné.", field: "fullName" });
        return;
      }
      setPending(true);
      const res = await saveProfile({ fullName });
      setPending(false);
      if (!res.ok) return setError({ message: res.error, field: res.field });
      return go(2);
    }

    if (step === 2) {
      if (name.trim().length < 2) {
        setError({ message: "Le nom doit faire au moins 2 caractères.", field: "name" });
        return;
      }
      if (slugStatus !== "available") {
        setEditingSlug(true);
        return;
      }
      setPending(true);
      const res = await saveStore({ storeId, name, slug, country });
      setPending(false);
      if (!res.ok) {
        if (res.field === "slug") {
          setRemote({ slug, status: "taken", message: res.error });
          setEditingSlug(true);
          return;
        }
        return setError({ message: res.error, field: res.field });
      }
      setStoreId(res.data.storeId);
      return go(3);
    }

    if (step === 3 && storeId) {
      if (uploading) return;
      setPending(true);
      const res = await saveAppearance({ storeId, logoUrl, accentColor: color });
      setPending(false);
      if (!res.ok) return setError({ message: res.error });
      return go(4);
    }

    if (step === 4 && storeId) {
      setPending(true);
      const res = await saveDescription({ storeId, description });
      setPending(false);
      if (!res.ok) return setError({ message: res.error, field: res.field });
      return go("done");
    }
  }

  async function onLogoSelected(file: File | undefined) {
    if (!file || !storeId) return;
    setLogoError(undefined);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setLogoError("Choisissez une image JPG, PNG ou WebP.");
      return;
    }
    setUploading(true);
    try {
      const blob = await squareImage(file, 512);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      // Nom unique : le navigateur et le CDN peuvent garder l'image en cache longtemps.
      const path = `${storeId}/logo-${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const bucket = supabase.storage.from("public-assets");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      setLogoUrl(bucket.getPublicUrl(path).data.publicUrl);
    } catch {
      setLogoError("Envoi impossible. Vérifiez votre connexion puis réessayez.");
    } finally {
      setUploading(false);
    }
  }

  if (step === "done") {
    return <DoneScreen name={name} slug={slug} color={color} logoUrl={logoUrl} />;
  }

  const host = `${slug || "votre-boutique"}.${ROOT_DOMAIN}`;
  const countryInfo = findCountry(country);
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      {/* En-tête : progression */}
      <header className="flex flex-col gap-3.5 px-4 pt-4">
        <div className="flex h-8 items-center justify-between">
          <span className="text-[13px] font-medium text-ink-muted">
            Étape {step} sur {TOTAL}
          </span>
          {storeId && step >= 3 ? (
            <Link href="/dashboard" className="-mr-2 rounded-field px-2 py-1.5 text-sm font-medium text-ink-soft hover:text-ink">
              Plus tard
            </Link>
          ) : null}
        </div>
        <div
          role="progressbar"
          aria-label="Progression"
          aria-valuemin={1}
          aria-valuemax={TOTAL}
          aria-valuenow={step}
          className="grid grid-cols-4 gap-1.5"
        >
          {Array.from({ length: TOTAL }, (_, i) => (
            <span
              key={i}
              className={cn("h-1 rounded-full transition-colors duration-300", i < step ? "bg-brand" : "bg-line-strong")}
            />
          ))}
        </div>
      </header>

      <div className="flex flex-col gap-6 px-4 pt-7 pb-32">
        {step === 1 ? (
          <>
            <StepTitle title="Bienvenue sur Boutiko" subtitle="Deux infos pour commencer. Tout se fait en 2 minutes." />
            <Field
              label="Votre nom"
              name="fullName"
              autoComplete="name"
              placeholder="Awa Koné"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={fieldError("fullName")}
              maxLength={80}
              className="[&_input]:h-12"
              autoFocus
            />
            <SelectField
              label="Votre pays"
              name="country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              hint={countryInfo ? `Vos prix seront en ${CURRENCY_LABEL[countryInfo.currency] ?? countryInfo.currency}.` : undefined}
              error={fieldError("country")}
              className="[&_select]:h-12"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </SelectField>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <StepTitle title="Comment s'appelle votre boutique ?" subtitle="Vous pourrez le changer plus tard." />
            <Field
              label="Nom de la boutique"
              name="storeName"
              placeholder="Studio Awa"
              autoComplete="organization"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              error={fieldError("name")}
              maxLength={80}
              className="[&_input]:h-12"
              autoFocus={!name}
            />

            <div className="flex flex-col gap-1.5">
              <span id="slug-label" className="text-sm font-medium">
                Votre adresse
              </span>
              {editingSlug ? (
                <div
                  className={cn(
                    "flex h-12 items-center overflow-hidden rounded-field border border-line-strong bg-white transition-colors focus-within:border-brand",
                    (slugStatus === "invalid" || slugStatus === "taken") && "border-danger focus-within:border-danger",
                  )}
                >
                  <input
                    aria-labelledby="slug-label"
                    aria-describedby="slug-help"
                    aria-invalid={slugStatus === "invalid" || slugStatus === "taken" || undefined}
                    value={slug}
                    onChange={(e) => {
                      setSlug(cleanSlugInput(e.target.value));
                      setSlugTouched(true);
                    }}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="url"
                    autoFocus
                    className="h-full min-w-0 flex-1 bg-transparent pl-3 text-base font-semibold text-ink outline-none"
                  />
                  <span className="shrink-0 pr-3 text-[15px] text-ink-muted">.{ROOT_DOMAIN}</span>
                </div>
              ) : (
                <div className="flex h-12 items-center justify-between gap-2 rounded-field border border-line-strong bg-sidebar px-3">
                  <span className="min-w-0 truncate text-[15px]">
                    <strong className="font-semibold">{slug || "votre-boutique"}</strong>
                    <span className="text-ink-muted">.{ROOT_DOMAIN}</span>
                  </span>
                  <SlugBadge status={slugStatus} />
                </div>
              )}
              <div id="slug-help" className="flex min-h-8 items-center justify-between gap-3">
                <SlugHelp
                  status={slugStatus}
                  message={slugMessage}
                  editing={editingSlug}
                  suggestion={suggestSlug(slug, country)}
                  onUseSuggestion={(s) => {
                    setSlug(s);
                    setSlugTouched(true);
                  }}
                />
                {!editingSlug ? (
                  <button
                    type="button"
                    onClick={() => setEditingSlug(true)}
                    className="pressable -mr-2 h-8 shrink-0 rounded-[8px] px-2 text-[13px] font-semibold text-brand-2 hover:bg-subtle"
                  >
                    Modifier
                  </button>
                ) : null}
              </div>
            </div>

            <Preview label="Aperçu">
              <StoreAvatar name={name} color={color} logoUrl={logoUrl} size={44} />
              <PreviewText name={name} host={host} />
            </Preview>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <StepTitle title="Donnez-lui votre style" subtitle="Un logo et une couleur. Vous pourrez les changer plus tard." />

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Logo (facultatif)</span>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <StoreAvatar name={name} color={color} logoUrl={logoUrl} size={72} />
                  {uploading ? (
                    <span className="absolute inset-0 flex items-center justify-center rounded-[17px] bg-white/80">
                      <Loader2 aria-hidden className="size-6 animate-spin text-brand" />
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col items-start gap-1">
                  <label
                    className={cn(
                      "pressable inline-flex h-11 cursor-pointer items-center gap-2 rounded-field border border-line-strong bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-sidebar has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                      uploading && "pointer-events-none text-ink-muted",
                    )}
                  >
                    <ImagePlus aria-hidden className="size-[18px]" strokeWidth={1.8} />
                    {uploading ? "Envoi…" : logoUrl ? "Changer le logo" : "Ajouter un logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        void onLogoSelected(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {logoUrl && !uploading ? (
                    <button
                      type="button"
                      onClick={() => setLogoUrl(null)}
                      className="pressable h-8 rounded-[8px] px-1 text-[13px] font-medium text-ink-muted hover:text-ink"
                    >
                      Retirer le logo
                    </button>
                  ) : (
                    <span className="text-xs text-ink-muted">JPG, PNG ou WebP, carré de préférence.</span>
                  )}
                </div>
              </div>
              {logoError ? (
                <p role="alert" className="text-[13px] text-danger">
                  {logoError}
                </p>
              ) : null}
            </div>

            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2.5 text-sm font-medium">
                Couleur <span className="font-normal text-ink-muted">· {STORE_COLORS.find((c) => c.value === color)?.name}</span>
              </legend>
              <div className="grid grid-cols-4 gap-2.5">
                {STORE_COLORS.map((c) => {
                  const selected = c.value === color;
                  return (
                    <label
                      key={c.value}
                      className={cn(
                        "pressable flex h-12 cursor-pointer items-center justify-center rounded-field border has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                        selected ? "border-ink" : "border-line-strong hover:border-[#c9c9cd]",
                      )}
                    >
                      <input
                        type="radio"
                        name="color"
                        value={c.value}
                        checked={selected}
                        onChange={() => setColor(c.value)}
                        aria-label={c.name}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className="flex size-7 items-center justify-center rounded-full text-white"
                        style={{ background: c.value }}
                      >
                        {selected ? <Check className="size-4" strokeWidth={3} /> : null}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Preview label="Aperçu">
              <StoreAvatar name={name} color={color} logoUrl={logoUrl} size={44} />
              <PreviewText name={name} host={host} />
              <span
                aria-hidden
                className="ml-auto flex h-9 shrink-0 items-center rounded-[8px] px-3 text-[13px] font-semibold text-white transition-colors"
                style={{ background: color }}
              >
                Acheter
              </span>
            </Preview>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <StepTitle title="Présentez votre boutique" subtitle="En une ou deux phrases : ce que vous vendez, et pour qui." />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="description" className="text-sm font-medium">
                Présentation (facultatif)
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                maxLength={STORE_DESCRIPTION_MAX}
                placeholder="Ebooks et formations pour apprendre la couture à la maison, même en partant de zéro."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-describedby="description-count"
                aria-invalid={fieldError("description") ? true : undefined}
                autoFocus
                className="w-full resize-none rounded-field border border-line-strong bg-white px-3 py-2.5 text-base leading-relaxed text-ink transition-colors placeholder:text-ink-muted hover:border-[#c9c9cd] focus:border-brand focus:outline-none focus-visible:outline-none aria-invalid:border-danger"
              />
              <span id="description-count" className="self-end text-xs text-ink-muted tabular-nums">
                {description.length}/{STORE_DESCRIPTION_MAX}
              </span>
            </div>
          </>
        ) : null}

        {error && !error.field ? (
          <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger">
            {error.message}
          </p>
        ) : null}
      </div>

      {/* Actions, toujours à portée de pouce */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white">
        <div className="mx-auto flex w-full max-w-[480px] gap-2.5 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          {step > 1 ? (
            <Button
              variant="secondary"
              size="lg"
              disabled={pending}
              onClick={() => go((step - 1) as WizardStep)}
              className="h-[52px]"
            >
              Retour
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            state={pending ? "loading" : "idle"}
            disabled={uploading || (step === 2 && (slugStatus === "checking" || slugStatus === "empty"))}
          >
            {step === TOTAL ? "Terminer" : "Continuer"}
            {step === TOTAL ? null : <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />}
          </Button>
        </div>
      </div>
    </form>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em] text-balance">{title}</h1>
      <p className="text-[15px] leading-relaxed text-ink-muted">{subtitle}</p>
    </div>
  );
}

function Preview({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-3 rounded-card border border-line-strong p-4">{children}</div>
    </div>
  );
}

function PreviewText({ name, host }: { name: string; host: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <strong className="truncate text-base font-semibold">{name.trim() || "Votre boutique"}</strong>
      <span className="truncate text-[13px] text-ink-muted">{host}</span>
    </div>
  );
}

function SlugBadge({ status }: { status: SlugStatus | "checking" | "empty" }) {
  if (status === "available") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-2">
        <Check aria-hidden className="size-3.5" strokeWidth={3} />
        Disponible
      </span>
    );
  }
  if (status === "checking") {
    return <Loader2 aria-label="Vérification" className="size-4 shrink-0 animate-spin text-ink-muted" />;
  }
  if (status === "taken") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-danger">
        <X aria-hidden className="size-3.5" strokeWidth={3} />
        Déjà prise
      </span>
    );
  }
  return null;
}

function SlugHelp({
  status,
  message,
  editing,
  suggestion,
  onUseSuggestion,
}: {
  status: SlugStatus | "checking" | "empty";
  message?: string;
  editing: boolean;
  suggestion: string | null;
  onUseSuggestion: (slug: string) => void;
}) {
  if (status === "taken") {
    return (
      <span className="text-xs text-danger">
        {message ?? "Cette adresse est déjà prise."}
        {suggestion ? (
          <>
            {" "}
            <button
              type="button"
              onClick={() => onUseSuggestion(suggestion)}
              className="font-semibold text-brand-2 underline underline-offset-2"
            >
              Prendre « {suggestion} »
            </button>
          </>
        ) : null}
      </span>
    );
  }
  if (status === "invalid") return <span className="text-xs text-danger">{message}</span>;
  if (editing) {
    if (status === "available") {
      return (
        <span className="flex items-center gap-1 text-xs font-semibold text-brand-2">
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
          Disponible
        </span>
      );
    }
    if (status === "checking") return <span className="text-xs text-ink-muted">Vérification…</span>;
    return <span className="text-xs text-ink-muted">Lettres sans accents, chiffres et tirets.</span>;
  }
  return <span className="text-xs text-ink-muted">Créée automatiquement à partir du nom.</span>;
}

function suggestSlug(slug: string, country: string): string | null {
  if (!slug) return null;
  const base = slug.replace(/-+$/, "").slice(0, 36);
  for (const candidate of [`${base}-${country.toLowerCase()}`, `${base}-shop`, `${base}-2`]) {
    if (candidate !== slug && !slugError(candidate)) return candidate;
  }
  return null;
}

function DoneScreen({ name, slug, color, logoUrl }: { name: string; slug: string; color: string; logoUrl: string | null }) {
  const host = storeHost(slug);
  const url = `https://${host}`;
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers refusé : l'adresse reste affichée et sélectionnable.
    }
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Découvrez ma boutique ${name} : ${url}`)}`;

  return (
    <div className="flex flex-1 flex-col gap-7 px-4 pt-10 pb-8">
      <div className="flex flex-col items-start gap-4">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-ink motion-safe:animate-pop">
          <Check aria-hidden className="size-7" strokeWidth={3} />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em]">Votre boutique est prête</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            Ajoutez un premier produit, puis partagez votre lien sur WhatsApp, Facebook ou TikTok.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
        <div className="flex items-center gap-3">
          <StoreAvatar name={name} color={color} logoUrl={logoUrl} size={44} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <strong className="truncate text-base font-semibold">{name}</strong>
            <span className="truncate text-[13px] text-ink-muted select-all">{host}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => void copy()} aria-live="polite">
            {copied ? <Check aria-hidden strokeWidth={2.6} /> : <Copy aria-hidden strokeWidth={2} />}
            {copied ? "Lien copié" : "Copier le lien"}
          </Button>
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable inline-flex h-11 items-center justify-center gap-2 rounded-field bg-[#25D366] px-4 text-sm font-semibold text-[#073b1d] transition-colors hover:bg-[#20bd5a]"
          >
            WhatsApp
          </a>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-2.5">
        <ButtonLink href="/dashboard/produits/nouveau" size="lg">
          Ajouter mon premier produit
        </ButtonLink>
        <ButtonLink href="/dashboard" variant="ghost" size="lg">
          Aller au tableau de bord
        </ButtonLink>
      </div>
    </div>
  );
}
