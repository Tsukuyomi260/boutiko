"use client";

import { ArrowRight, ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, ButtonLink, iconButtonClasses, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { DoneTitle, StepBody, WIZARD_PANEL, WizardShell, type StepError } from "@/components/wizard";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { parsePrice, PRODUCT_NAME_MAX, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { useErrorFocus } from "@/lib/use-error-focus";
import { useSteps } from "@/lib/use-steps";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager, type FileStatus } from "../_components/file-manager";
import { LessonManager, type LessonManagerHandle } from "../_components/lesson-manager";
import { PriceFields } from "../_components/price-fields";
import { ServiceFields, TYPE_ICONS } from "../_components/product-bits";
import { ProductLinks } from "../_components/product-links";
import { PreviewButton, PreviewPanel, type PreviewPart, type PreviewStore, type ProductDraft } from "../_components/product-preview";
import { finishProduct, saveProductBasics, saveServiceDetails, type LessonRow } from "../actions";

const STEPS = ["Type", "Infos", "Contenu", "Page produit"];
const HREFS = ["", "#etape-2", "#etape-3", "#etape-4"];

const LIST_HREF = "/dashboard/produits";
const NAME_EXAMPLE: Record<ProductType, string> = {
  file: "Guide complet de la couture",
  course: "Formation : lancer son e-commerce",
  service: "Séance de coaching (1 h)",
};

export type WizardStore = PreviewStore & { id: string; slug: string; currency: string };

/** Création d'un produit en 4 étapes, avec la page de vente en direct à côté. */
export function ProductWizard({ store }: { store: WizardStore }) {
  // Next garde les pages quittées en mémoire. Une nouvelle visite repart de zéro ;
  // le retour arrière du navigateur, lui, retrouve la saisie.
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  return <Wizard key={`${bfcacheId}-${round}`} store={store} onRestart={() => setRound((r) => r + 1)} />;
}

function Wizard({ store, onRestart }: { store: WizardStore; onRestart: () => void }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const lessonManager = useRef<LessonManagerHandle>(null);

  const [published, setPublished] = useState(false);
  const [type, setType] = useState<ProductType | null>(null);
  /** Type survolé à l'étape 1 : l'aperçu le montre avant le choix. */
  const [hinted, setHinted] = useState<ProductType | null>(null);
  const [product, setProduct] = useState<{ id: string; slug: string } | null>(null);

  const [name, setName] = useState("");
  const [baseInput, setBaseInput] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [summary, setSummary] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  const [content, setContent] = useState<FileStatus>({ files: [], busy: false });
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [externalUrl, setExternalUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [description, setDescription] = useState("");

  const [error, setError] = useState<StepError>();
  const [nextState, setNextState] = useState<ButtonState>("idle");
  const [draftState, setDraftState] = useState<ButtonState>("idle");
  const pending = nextState !== "idle" || draftState !== "idle";

  const { step, go } = useSteps({
    hrefs: HREFS,
    onChange: () => setError(undefined),
    exit: published ? () => router.replace(LIST_HREF) : undefined,
  });

  const { currency } = store;
  const base = parsePrice(baseInput, currency);
  const promo = parsePrice(promoInput, currency);
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  /** Enregistre la saisie et retire le message d'erreur devenu faux. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setError(undefined);
    };

  useErrorFocus(form, error);

  /* ─── Enregistrement ─────────────────────────────────────────────────── */
  /** Lance un enregistrement ; renvoie true s'il a réussi, sinon affiche l'erreur. */
  async function run(setState: (s: ButtonState) => void, action: () => Promise<{ ok: true } | { ok: false; error: string; field?: string }>) {
    setState("loading");
    const res = await callAction(action());
    if (!res.ok) {
      setState("idle");
      setError({ message: res.error, field: res.field });
      return false;
    }
    return true;
  }

  async function saveInfos() {
    if (!type) return;
    if (name.trim().length < 2) return setError({ message: "Donnez un nom à votre produit.", field: "name" });
    if (base == null) return setError({ message: "Indiquez un prix, ou 0 si c'est gratuit.", field: "base" });
    if (promoInput && (promo == null || promo >= base)) return setError({ message: "Plus bas que le prix de base.", field: "promo" });
    const ok = await run(setNextState, async () => {
      const res = await saveProductBasics({ productId: product?.id, type, name, basePrice: base, promoPrice: promo, summary, coverUrl });
      if (res.ok) setProduct({ id: res.data.productId, slug: res.data.slug });
      return res;
    });
    if (!ok) return;
    setNextState("idle");
    go(3);
  }

  async function saveContent() {
    if (!product) return;
    if (type === "file") {
      if (content.busy) return setError({ message: "Patientez\u00a0: l'envoi des fichiers n'est pas terminé." });
      if (content.files.length === 0) return setError({ message: "Ajoutez au moins un fichier." });
    }
    if (type === "course") {
      // Une leçon commencée mais pas encore ajoutée ne doit pas se perdre.
      const added = await lessonManager.current?.flush();
      if (added === false) return;
      if (lessonManager.current?.count() === 0) return setError({ message: "Ajoutez au moins une leçon." });
    }
    if (type === "service") {
      const ok = await run(setNextState, () => saveServiceDetails({ productId: product.id, externalUrl, instructions }));
      if (!ok) return;
      setNextState("idle");
    }
    go(4);
  }

  function finish(publish: boolean) {
    // Le service a déjà donné ses instructions à l'étape précédente.
    return finishProduct({ productId: product!.id, description, publish, ...(type !== "service" ? { instructions } : {}) });
  }

  async function publish() {
    if (!product || !(await run(setNextState, () => finish(true)))) return;
    setNextState("success");
    // Laisse la coche se dessiner avant l'écran final.
    setTimeout(() => {
      setPublished(true);
      window.scrollTo({ top: 0 });
    }, 650);
  }

  async function saveDraft() {
    if (!product || pending || !(await run(setDraftState, () => finish(false)))) return;
    setDraftState("success");
    setTimeout(() => router.push(LIST_HREF), 500);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(undefined);
    if (step === 1) {
      if (type) go(2);
    } else if (step === 2) void saveInfos();
    else if (step === 3) void saveContent();
    else void publish();
  }

  /* ─── Affichage ──────────────────────────────────────────────────────── */
  const draft: ProductDraft = {
    type: (step === 1 ? hinted : null) ?? type ?? "file",
    name,
    summary,
    coverUrl,
    base,
    promo,
    currency,
    description,
    files: content.files,
    lessons,
  };
  const part: PreviewPart = published || step < 3 ? "top" : step === 3 ? "included" : "description";
  const preview = { store, draft, part };

  if (published && product) {
    return (
      <WizardShell lead={<CloseLink />} title="Produit publié" preview={<PreviewPanel {...preview} note="Ce que vos clients voient." className={WIZARD_PANEL} />}>
        <div className="flex flex-col gap-6">
          <DoneTitle title="Votre produit est en ligne" subtitle="Partagez un de ces liens&nbsp;: vos clients peuvent acheter dès maintenant." />
          <ProductLinks storeSlug={store.slug} productSlug={product.slug} name={name.trim()} />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button variant="secondary" size="lg" onClick={onRestart}>
              <Plus aria-hidden className="turn" strokeWidth={2.4} />
              Ajouter un autre produit
            </Button>
            <ButtonLink href={LIST_HREF} variant="ghost" size="lg">
              Voir mes produits
            </ButtonLink>
          </div>
        </div>
      </WizardShell>
    );
  }

  const next = (className?: string) =>
    step === 4 ? (
      <Button type="submit" className={className} state={nextState} disabled={draftState !== "idle"}>
        Publier
      </Button>
    ) : (
      <Button type="submit" className={className} state={nextState}>
        Continuer
        <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
      </Button>
    );

  return (
    <form ref={form} onSubmit={onSubmit} noValidate>
      <WizardShell
        lead={<CloseLink />}
        title="Nouveau produit"
        steps={{ names: STEPS, current: step, onGo: go, locked: pending }}
        next={step > 1 || type ? next : undefined}
        extra={
          step === 4 ? (
            <Button variant="secondary" state={draftState} disabled={nextState !== "idle"} onClick={() => void saveDraft()}>
              Garder en brouillon
            </Button>
          ) : null
        }
        aside={step > 1 ? <PreviewButton {...preview} className="lg:hidden" /> : null}
        preview={<PreviewPanel {...preview} className={WIZARD_PANEL} />}
      >
        {step === 1 ? (
          <StepBody title="Que voulez-vous vendre&nbsp;?" subtitle="Choisissez ce qui correspond le mieux.">
            <div role="radiogroup" aria-label="Type de produit" className="flex flex-col gap-3">
              {(Object.keys(PRODUCT_TYPES) as ProductType[]).map((t) => (
                <TypeOption
                  key={t}
                  type={t}
                  selected={type === t}
                  // Le type ne change plus une fois le produit créé.
                  locked={Boolean(product) && type !== t}
                  onHint={setHinted}
                  onSelect={() => {
                    setType(t);
                    go(2);
                  }}
                />
              ))}
            </div>
            <p className="text-sm text-ink-muted">Le type ne pourra plus être changé ensuite.</p>
          </StepBody>
        ) : null}

        {step === 2 && type ? (
          <StepBody title="Les infos essentielles" subtitle="Ce que l'acheteur voit en premier." error={error}>
            <CoverPicker storeId={store.id} value={coverUrl} onChange={edit(setCoverUrl)} />
            <Field
              label="Nom du produit"
              name="name"
              placeholder={NAME_EXAMPLE[type]}
              value={name}
              onChange={(e) => edit(setName)(e.target.value)}
              error={fieldError("name")}
              maxLength={PRODUCT_NAME_MAX}
            />
            <PriceFields
              currency={currency}
              base={baseInput}
              onBase={edit(setBaseInput)}
              promo={promoInput}
              onPromo={edit(setPromoInput)}
              errors={{ base: fieldError("base"), promo: fieldError("promo") }}
            />
            <TextArea
              label="Résumé en une phrase"
              optional
              placeholder="Apprenez à coudre vos propres vêtements en 30 jours, même sans expérience."
              value={summary}
              onChange={edit(setSummary)}
              max={PRODUCT_SUMMARY_MAX}
              rows={3}
              error={fieldError("summary")}
            />
          </StepBody>
        ) : null}

        {/* Fichiers et leçons restent en place d'une étape à l'autre : un envoi en cours continue. */}
        {product && type === "file" ? (
          <StepBody hidden={step !== 3} title="Ajoutez vos fichiers" subtitle="L'acheteur les télécharge juste après le paiement." error={error}>
            <FileManager storeId={store.id} productId={product.id} onStatus={edit(setContent)} />
          </StepBody>
        ) : null}
        {product && type === "course" ? (
          <StepBody hidden={step !== 3} title="Ajoutez vos leçons" subtitle="Collez un lien YouTube ou Vimeo, ou écrivez la leçon." error={error} onInput={() => setError(undefined)}>
            <LessonManager ref={lessonManager} productId={product.id} onChange={edit(setLessons)} />
          </StepBody>
        ) : null}
        {step === 3 && type === "service" ? (
          <StepBody title="Après le paiement" subtitle="Dites à l'acheteur comment profiter de votre service." error={error}>
            <ServiceFields
              externalUrl={externalUrl}
              onExternalUrl={edit(setExternalUrl)}
              instructions={instructions}
              onInstructions={edit(setInstructions)}
              errors={{ externalUrl: fieldError("externalUrl"), instructions: fieldError("instructions") }}
            />
          </StepBody>
        ) : null}

        {step === 4 && type ? (
          <StepBody title="Votre page produit" subtitle="Racontez ce que l'acheteur va obtenir&nbsp;: c'est ce qui fait vendre." error={error}>
            <RichEditor
              label="Description"
              value={description}
              onChange={edit(setDescription)}
              storeId={store.id}
              placeholder="Présentez votre produit : ce qu'il contient, à qui il s'adresse, ce que l'acheteur va apprendre ou obtenir…"
              stickyTopClass="top-[93px] lg:top-[86px]"
              error={fieldError("description")}
            />
            {type !== "service" ? (
              <details className="group rounded-card border border-line-strong" open={Boolean(instructions) || Boolean(fieldError("instructions"))}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-card p-[18px] [&::-webkit-details-marker]:hidden">
                  <span className="flex flex-col">
                    <span className="text-[17px] font-semibold tracking-[-0.02em]">
                      Message après l&apos;achat <span className="text-sm font-normal tracking-normal text-ink-muted">(facultatif)</span>
                    </span>
                    <span className="text-sm text-ink-muted">Groupe WhatsApp, conseils, prochaines étapes…</span>
                  </span>
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" strokeWidth={2} />
                </summary>
                <div className="px-[18px] pb-[18px]">
                  <RichEditor
                    label="Message affiché juste après le paiement"
                    value={instructions}
                    onChange={edit(setInstructions)}
                    storeId={store.id}
                    placeholder="Merci pour votre achat ! Rejoignez le groupe WhatsApp des élèves…"
                    stickyTopClass="top-[93px] lg:top-[86px]"
                    error={fieldError("instructions")}
                  />
                </div>
              </details>
            ) : null}
            <Button variant="ghost" className="lg:hidden" state={draftState} disabled={nextState !== "idle"} onClick={() => void saveDraft()}>
              Garder en brouillon
            </Button>
          </StepBody>
        ) : null}
      </WizardShell>
    </form>
  );
}

function CloseLink() {
  return (
    <Link href={LIST_HREF} aria-label="Fermer" title="Fermer" className={iconButtonClasses("size-[46px] lg:size-12")}>
      <X aria-hidden strokeWidth={2} />
    </Link>
  );
}

function TypeOption({
  type,
  selected,
  locked,
  onHint,
  onSelect,
}: {
  type: ProductType;
  selected: boolean;
  locked: boolean;
  onHint: (type: ProductType | null) => void;
  onSelect: () => void;
}) {
  const Icon = TYPE_ICONS[type];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={locked}
      onClick={onSelect}
      onPointerEnter={() => onHint(type)}
      onPointerLeave={() => onHint(null)}
      onFocus={() => onHint(type)}
      onBlur={() => onHint(null)}
      className={cn(
        "pressable flex w-full items-center gap-4 rounded-card border-[1.5px] p-4 text-left lg:p-5",
        selected ? "border-brand bg-tint" : "border-line-strong bg-white hover:border-brand",
        locked && "opacity-45",
      )}
    >
      <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-[19px]", selected ? "bg-brand text-white" : "bg-tint text-brand")}>
        <Icon aria-hidden className="size-[26px]" strokeWidth={1.7} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="text-[17px] font-semibold tracking-[-0.02em]">{PRODUCT_TYPES[type].label}</strong>
        <span className="text-[14.5px] text-pretty text-ink-muted">{PRODUCT_TYPES[type].description}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={2} />
    </button>
  );
}
