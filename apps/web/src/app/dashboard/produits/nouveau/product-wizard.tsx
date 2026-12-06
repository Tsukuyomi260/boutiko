"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronRight, FileText, Plus, X } from "lucide-react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, ButtonLink, DrawnCheck, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { parsePrice, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager } from "../_components/file-manager";
import { LessonManager } from "../_components/lesson-manager";
import { PriceFields } from "../_components/price-fields";
import { PriceLine, ServiceFields, TYPE_ICONS } from "../_components/product-bits";
import { ProductLinks } from "../_components/product-links";
import { finishProduct, saveProductBasics, saveServiceDetails } from "../actions";

type Step = 1 | 2 | 3 | 4 | "done";
const TOTAL = 4;

type FormError = { message: string; field?: string };

export type WizardStore = { id: string; slug: string; name: string; currency: string };

export function ProductWizard({ store }: { store: WizardStore }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [type, setType] = useState<ProductType | null>(null);
  const [productId, setProductId] = useState<string | null>(null);
  const [productSlug, setProductSlug] = useState("");

  const [name, setName] = useState("");
  const [baseInput, setBaseInput] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [showPromo, setShowPromo] = useState(false);
  const [summary, setSummary] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  const [fileStatus, setFileStatus] = useState({ done: 0, busy: false });
  const [lessonCount, setLessonCount] = useState(0);
  const [externalUrl, setExternalUrl] = useState("");
  const [instructions, setInstructions] = useState("");

  const [description, setDescription] = useState("");
  const [error, setError] = useState<FormError>();
  const [pending, setPending] = useState(false);
  const [publishState, setPublishState] = useState<ButtonState>("idle");
  const [draftState, setDraftState] = useState<ButtonState>("idle");

  const currency = store.currency;
  const base = parsePrice(baseInput, currency);
  const promo = showPromo ? parsePrice(promoInput, currency) : null;
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  // Stables : passées aux gestionnaires de fichiers / leçons.
  const onFileStatus = useCallback((s: { done: number; busy: boolean }) => setFileStatus(s), []);
  const onLessonCount = useCallback((n: number) => setLessonCount(n), []);

  function go(next: Step) {
    setError(undefined);
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(undefined);

    if (step === 2 && type) {
      if (name.trim().length < 2) return setError({ message: "Donnez un nom à votre produit.", field: "name" });
      if (base == null) return setError({ message: "Indiquez un prix, ou 0 si c'est gratuit.", field: "base" });
      if (showPromo && promoInput && (promo == null || promo >= base)) {
        return setError({ message: "Le prix promotionnel doit être plus bas que le prix de base.", field: "promo" });
      }
      setPending(true);
      const res = await saveProductBasics({ productId, type, name, basePrice: base, promoPrice: promo, summary, coverUrl });
      setPending(false);
      if (!res.ok) return setError({ message: res.error, field: res.field });
      setProductId(res.data.productId);
      setProductSlug(res.data.slug);
      return go(3);
    }

    if (step === 3 && productId) {
      if (type === "file") {
        if (fileStatus.busy) return setError({ message: "Patientez : l'envoi des fichiers n'est pas terminé." });
        if (fileStatus.done === 0) return setError({ message: "Ajoutez au moins un fichier." });
        return go(4);
      }
      if (type === "course") {
        if (lessonCount === 0) return setError({ message: "Ajoutez au moins une leçon." });
        return go(4);
      }
      if (type === "service") {
        setPending(true);
        const res = await saveServiceDetails({ productId, externalUrl, instructions });
        setPending(false);
        if (!res.ok) return setError({ message: res.error, field: res.field });
        return go(4);
      }
    }

    if (step === 4 && productId) {
      setPending(true);
      setPublishState("loading");
      const res = await finishProduct({ productId, description, publish: true, ...(type !== "service" ? { instructions } : {}) });
      if (!res.ok) {
        setPending(false);
        setPublishState("idle");
        return setError({ message: res.error, field: res.field });
      }
      setPublishState("success");
      // Laisse la coche se dessiner avant l'écran final.
      await new Promise((r) => setTimeout(r, 650));
      setPending(false);
      setPublishState("idle");
      return go("done");
    }
  }

  async function saveDraft() {
    if (!productId || pending) return;
    setPending(true);
    setDraftState("loading");
    const res = await finishProduct({ productId, description, publish: false, ...(type !== "service" ? { instructions } : {}) });
    if (!res.ok) {
      setPending(false);
      setDraftState("idle");
      return setError({ message: res.error, field: res.field });
    }
    setDraftState("success");
    await new Promise((r) => setTimeout(r, 500));
    router.push("/dashboard/produits");
  }

  if (step === "done" && type) {
    const TypeIcon = TYPE_ICONS[type];
    return (
      <div className="flex flex-col gap-6 px-4 pt-8 pb-10 lg:px-0">
        <div className="flex flex-col items-start gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-ink motion-safe:animate-pop">
            <DrawnCheck size={28} />
          </span>
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em]">Votre produit est en ligne</h1>
            <p className="text-[15px] leading-relaxed text-ink-muted">
              Partagez un de ces liens : vos clients peuvent acheter dès maintenant.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-card bg-subtle p-3">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-tint text-brand">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt="" className="size-full object-cover" />
            ) : (
              <TypeIcon aria-hidden className="size-6" strokeWidth={1.6} />
            )}
          </div>
          <div className="flex min-w-0 flex-col">
            <strong className="truncate text-[15px] font-semibold">{name}</strong>
            <PriceLine base={base} promo={promo} currency={currency} />
          </div>
        </div>

        <ProductLinks storeSlug={store.slug} productSlug={productSlug} name={name} />

        <div className="flex flex-col gap-2.5 pt-2">
          <Button variant="secondary" size="lg" onClick={() => window.location.reload()}>
            <Plus aria-hidden className="turn" strokeWidth={2.4} />
            Ajouter un autre produit
          </Button>
          <ButtonLink href="/dashboard/produits" variant="ghost" size="lg">
            Voir mes produits
          </ButtonLink>
        </div>
      </div>
    );
  }

  const TypeIcon = type ? TYPE_ICONS[type] : FileText;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      {/* En-tête */}
      <header className="sticky top-0 z-20 flex flex-col gap-3 border-b border-line bg-white/95 px-4 pt-3 pb-3.5 backdrop-blur lg:static lg:border-0 lg:px-0 lg:pt-8">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/produits"
            aria-label="Fermer"
            className="pressable -ml-2 flex size-11 items-center justify-center rounded-field text-ink-soft hover:bg-subtle hover:text-ink"
          >
            <X aria-hidden className="size-5" strokeWidth={2} />
          </Link>
          <div className="flex flex-col leading-tight">
            <span className="text-[15px] font-bold">Nouveau produit</span>
            <span className="text-xs text-ink-muted">
              Étape {step} sur {TOTAL}
            </span>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Progression"
          aria-valuemin={1}
          aria-valuemax={TOTAL}
          aria-valuenow={step as number}
          className="grid grid-cols-4 gap-1.5"
        >
          {Array.from({ length: TOTAL }, (_, i) => (
            <span key={i} className="h-1 overflow-hidden rounded-full bg-line-strong">
              <span
                className="block h-full origin-left rounded-full bg-brand transition-transform duration-500 ease-[cubic-bezier(0.2,0.9,0.3,1)]"
                style={{ transform: `scaleX(${i < (step as number) ? 1 : 0})` }}
              />
            </span>
          ))}
        </div>
      </header>

      <div key={step} className="flex flex-col gap-6 px-4 pt-6 pb-36 motion-safe:animate-slide-in lg:px-0 lg:pb-8">
        {/* ——— 1. Type ——— */}
        {step === 1 ? (
          <>
            <StepTitle title="Que voulez-vous vendre ?" subtitle="Choisissez ce qui correspond le mieux. Vous ne pourrez plus le changer ensuite." />
            <div role="radiogroup" aria-label="Type de produit" className="flex flex-col gap-2.5">
              {(Object.keys(PRODUCT_TYPES) as ProductType[]).map((t) => {
                const Icon = TYPE_ICONS[t];
                const selected = type === t;
                const locked = Boolean(productId) && !selected;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={locked}
                    onClick={() => {
                      setType(t);
                      go(2);
                    }}
                    className={cn(
                      "pressable flex w-full items-center gap-3.5 rounded-card border p-4 text-left",
                      selected ? "border-brand bg-tint/60" : "border-line-strong bg-white hover:border-[#c9c9cd] hover:bg-sidebar",
                      locked && "opacity-45",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-12 shrink-0 items-center justify-center rounded-[12px]",
                        selected ? "bg-brand text-white" : "bg-tint text-brand",
                      )}
                    >
                      <Icon aria-hidden className="size-6" strokeWidth={1.8} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-[15px] font-semibold">{PRODUCT_TYPES[t].label}</span>
                      <span className="text-[13px] leading-snug text-ink-muted">{PRODUCT_TYPES[t].description}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={2} />
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {/* ——— 2. Infos ——— */}
        {step === 2 && type ? (
          <>
            <StepTitle title="Les infos essentielles" subtitle="Ce que l'acheteur voit en premier." />
            <CoverPicker storeId={store.id} value={coverUrl} onChange={setCoverUrl} />
            <Field
              label="Nom du produit"
              name="name"
              placeholder={
                type === "file"
                  ? "Guide complet de la couture"
                  : type === "course"
                    ? "Formation : lancer son e-commerce"
                    : "Séance de coaching (1 h)"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldError("name")}
              maxLength={140}
              className="[&_input]:h-12"
              autoFocus={!name}
            />
            <PriceFields
              currency={currency}
              base={baseInput}
              onBase={setBaseInput}
              promo={promoInput}
              onPromo={setPromoInput}
              showPromo={showPromo}
              onShowPromo={setShowPromo}
              errors={{ base: fieldError("base"), promo: fieldError("promo") }}
            />
            <TextArea
              label="Résumé en une phrase (facultatif)"
              placeholder="Apprenez à coudre vos propres vêtements en 30 jours, même sans expérience."
              value={summary}
              onChange={setSummary}
              max={PRODUCT_SUMMARY_MAX}
              rows={3}
              error={fieldError("summary")}
            />
          </>
        ) : null}

        {/* ——— 3. Contenu ——— */}
        {step === 3 && type === "file" && productId ? (
          <>
            <StepTitle title="Ajoutez vos fichiers" subtitle="L'acheteur les reçoit par e-mail juste après le paiement." />
            <FileManager storeId={store.id} productId={productId} onStatus={onFileStatus} />
          </>
        ) : null}

        {step === 3 && type === "course" && productId ? (
          <>
            <StepTitle title="Ajoutez vos leçons" subtitle="Collez un lien YouTube ou Vimeo (non répertorié), ou écrivez la leçon." />
            <LessonManager productId={productId} onCount={onLessonCount} />
          </>
        ) : null}

        {step === 3 && type === "service" ? (
          <>
            <StepTitle title="Après le paiement" subtitle="Dites à l'acheteur comment profiter de votre service." />
            <ServiceFields
              externalUrl={externalUrl}
              onExternalUrl={setExternalUrl}
              instructions={instructions}
              onInstructions={setInstructions}
              errors={{ externalUrl: fieldError("externalUrl"), instructions: fieldError("instructions") }}
            />
          </>
        ) : null}

        {/* ——— 4. Page produit ——— */}
        {step === 4 && type ? (
          <>
            <StepTitle title="Votre page produit" subtitle="Racontez ce que l'acheteur va obtenir : c'est ce qui fait vendre." />
            <div className="flex gap-3.5 rounded-card border border-line-strong p-3.5">
              <div className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-tint text-brand">
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt="" className="size-full object-cover" />
                ) : (
                  <TypeIcon aria-hidden className="size-7" strokeWidth={1.6} />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1 py-0.5">
                <span className="text-xs font-medium text-ink-muted">{PRODUCT_TYPES[type].label}</span>
                <strong className="line-clamp-2 text-[15px] leading-snug font-semibold">{name}</strong>
                <PriceLine base={base} promo={promo} currency={currency} />
              </div>
            </div>
            <RichEditor
              label="Description"
              value={description}
              onChange={setDescription}
              storeId={store.id}
              placeholder="Présentez votre produit : ce qu'il contient, à qui il s'adresse, ce que l'acheteur va apprendre ou obtenir…"
              stickyTopClass="top-[92px] lg:top-0"
            />
            {type !== "service" ? (
              <details className="group rounded-card border border-line-strong" open={Boolean(instructions)}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                  <span className="flex flex-col">
                    <span className="text-[15px] font-semibold">Instructions après achat</span>
                    <span className="text-[13px] text-ink-muted">Facultatif · affichées à l&apos;acheteur juste après le paiement</span>
                  </span>
                  <span className="text-[13px] font-semibold text-brand-2 group-open:hidden">Ajouter</span>
                </summary>
                <div className="flex flex-col gap-2 px-3.5 pb-3.5">
                  <RichEditor
                    label="Instructions"
                    value={instructions}
                    onChange={setInstructions}
                    storeId={store.id}
                    placeholder="🎉 Merci pour votre achat ! Rejoignez le groupe WhatsApp des élèves…"
                    stickyTopClass="top-[92px] lg:top-0"
                  />
                  {fieldError("instructions") ? <p className="text-[13px] text-danger">{fieldError("instructions")}</p> : null}
                </div>
              </details>
            ) : null}
          </>
        ) : null}

        {error && !error.field ? (
          <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger motion-safe:animate-fade-in">
            {error.message}
          </p>
        ) : null}
      </div>

      {/* Actions : collées en bas sur téléphone, dans le flux sur ordinateur */}
      {step !== 1 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:pb-10">
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-0 lg:pb-0">
            <div className="flex gap-2.5">
              <Button variant="secondary" size="lg" disabled={pending} onClick={() => go(((step as number) - 1) as Step)}>
                Retour
              </Button>
              {step === 4 ? (
                <Button type="submit" size="lg" className="flex-1" state={publishState} disabled={pending && publishState === "idle"}>
                  Publier le produit
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="lg"
                  className="flex-1"
                  state={pending ? "loading" : "idle"}
                  disabled={
                    (step === 3 && type === "file" && (fileStatus.busy || fileStatus.done === 0)) ||
                    (step === 3 && type === "course" && lessonCount === 0)
                  }
                >
                  Continuer
                  <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
                </Button>
              )}
            </div>
            {step === 4 ? (
              <Button variant="ghost" state={draftState} disabled={pending && draftState === "idle"} onClick={() => void saveDraft()}>
                Enregistrer en brouillon
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </form>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1 className="text-[24px] leading-tight font-bold tracking-[-0.02em] text-balance">{title}</h1>
      <p className="text-[15px] leading-relaxed text-ink-muted">{subtitle}</p>
    </div>
  );
}
