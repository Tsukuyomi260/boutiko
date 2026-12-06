"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  File as FileIcon,
  FileArchive,
  FileAudio,
  FileText,
  FileVideo,
  ImagePlus,
  Link2,
  Loader2,
  PlayCircle,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, ButtonLink, DrawnCheck, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { CopyButton, ShareButton } from "@/components/ui/share-buttons";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { squareImage } from "@/lib/image";
import { checkoutUrl, displayUrl, productUrl } from "@/lib/links";
import {
  currencySuffix,
  formatBytes,
  formatPriceTyping,
  parsePrice,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_SUMMARY_MAX,
  PRODUCT_TYPES,
  safeFileName,
  type ProductType,
} from "@/lib/products";
import { createClient } from "@/lib/supabase/client";
import { uploadErrorMessage, uploadWithProgress } from "@/lib/upload";
import {
  addLesson,
  addProductFile,
  finishProduct,
  removeLesson,
  removeProductFile,
  saveProductBasics,
  saveServiceDetails,
  type LessonRow,
} from "../actions";

type Step = 1 | 2 | 3 | 4 | "done";
const TOTAL = 4;

const TYPE_ICONS: Record<ProductType, LucideIcon> = {
  file: FileText,
  course: PlayCircle,
  service: CalendarCheck,
};

type UploadItem = {
  key: string;
  id?: string;
  name: string;
  size: number;
  mime: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
  file?: File;
};

type FormError = { message: string; field?: string };

export type WizardStore = { id: string; slug: string; name: string; currency: string };

export function ProductWizard({ store }: { store: WizardStore }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [type, setType] = useState<ProductType | null>(null);
  const [productId, setProductId] = useState<string | null>(null);
  const [productSlug, setProductSlug] = useState("");

  const [name, setName] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [compareInput, setCompareInput] = useState("");
  const [showCompare, setShowCompare] = useState(false);
  const [summary, setSummary] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState<string>();

  const [files, setFiles] = useState<UploadItem[]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [lessonOpen, setLessonOpen] = useState(true);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonVideo, setLessonVideo] = useState("");
  const [lessonText, setLessonText] = useState("");
  const [lessonState, setLessonState] = useState<ButtonState>("idle");

  const [externalUrl, setExternalUrl] = useState("");
  const [instructions, setInstructions] = useState("");

  const [description, setDescription] = useState("");
  const [error, setError] = useState<FormError>();
  const [pending, setPending] = useState(false);
  const [publishState, setPublishState] = useState<ButtonState>("idle");
  const [draftState, setDraftState] = useState<ButtonState>("idle");

  const currency = store.currency;
  const price = parsePrice(priceInput, currency);
  const compareAt = showCompare ? parsePrice(compareInput, currency) : null;
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  function go(next: Step) {
    setError(undefined);
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  // ——— Étape 2 : image de couverture ———
  async function onCoverSelected(file: File | undefined) {
    if (!file) return;
    setCoverError(undefined);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setCoverError("Choisissez une image JPG, PNG ou WebP.");
      return;
    }
    setCoverUploading(true);
    try {
      const blob = await squareImage(file, 1080);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${store.id}/products/${crypto.randomUUID()}.${ext}`;
      const bucket = createClient().storage.from("public-assets");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      setCoverUrl(bucket.getPublicUrl(path).data.publicUrl);
    } catch {
      setCoverError("Envoi impossible. Vérifiez votre connexion puis réessayez.");
    } finally {
      setCoverUploading(false);
    }
  }

  // ——— Étape 3 : fichiers (envoyés un par un : plus fiable en 3G) ———
  function patchFile(key: string, patch: Partial<UploadItem>) {
    setFiles((list) => list.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  }

  function enqueue(item: UploadItem) {
    queue.current = queue.current.then(() => uploadOne(item));
  }

  async function uploadOne(item: UploadItem) {
    if (!productId || !item.file) return;
    patchFile(item.key, { status: "uploading", progress: 0, error: undefined });
    const path = `${store.id}/${productId}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(item.name)}`;
    try {
      await uploadWithProgress({
        bucket: "product-files",
        path,
        file: item.file,
        onProgress: (p) => patchFile(item.key, { progress: p }),
      });
      const res = await addProductFile({
        productId,
        path,
        fileName: item.name,
        mimeType: item.mime || null,
        size: item.size,
      });
      if (!res.ok) throw new Error(res.error);
      patchFile(item.key, { status: "done", progress: 1, id: res.data.id, file: undefined });
    } catch (e) {
      patchFile(item.key, {
        status: "error",
        error: e instanceof Error && !("reason" in e) ? e.message : uploadErrorMessage(e),
      });
    }
  }

  function onFilesSelected(list: FileList | null) {
    if (!list) return;
    const items: UploadItem[] = Array.from(list).map((file) => ({
      key: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      mime: file.type,
      progress: 0,
      status: "queued",
      file,
    }));
    setFiles((prev) => [...prev, ...items]);
    items.forEach(enqueue);
    setError(undefined);
  }

  async function removeFile(item: UploadItem) {
    setFiles((list) => list.filter((f) => f.key !== item.key));
    if (item.id) await removeProductFile({ fileId: item.id });
  }

  // ——— Étape 3 : leçons ———
  async function onAddLesson() {
    if (!productId || lessonState !== "idle") return;
    setError(undefined);
    setLessonState("loading");
    const res = await addLesson({ productId, title: lessonTitle, videoUrl: lessonVideo, content: lessonText });
    if (!res.ok) {
      setLessonState("idle");
      setError({ message: res.error, field: res.field });
      return;
    }
    setLessons((l) => [...l, res.data]);
    setLessonState("success");
    setTimeout(() => {
      setLessonTitle("");
      setLessonVideo("");
      setLessonText("");
      setLessonState("idle");
      setLessonOpen(false);
    }, 650);
  }

  async function onRemoveLesson(id: string) {
    setLessons((l) => l.filter((x) => x.id !== id));
    await removeLesson({ lessonId: id });
  }

  const uploadingFiles = files.some((f) => f.status === "uploading" || f.status === "queued");
  const doneFiles = files.filter((f) => f.status === "done").length;

  // ——— Navigation ———
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(undefined);

    if (step === 2 && type) {
      if (name.trim().length < 2) return setError({ message: "Donnez un nom à votre produit.", field: "name" });
      if (price == null) return setError({ message: "Indiquez un prix, ou 0 si c'est gratuit.", field: "price" });
      setPending(true);
      const res = await saveProductBasics({ productId, type, name, price, compareAt, summary, coverUrl });
      setPending(false);
      if (!res.ok) return setError({ message: res.error, field: res.field });
      setProductId(res.data.productId);
      setProductSlug(res.data.slug);
      return go(3);
    }

    if (step === 3 && productId) {
      if (type === "file") {
        if (uploadingFiles) return setError({ message: "Patientez : l'envoi des fichiers n'est pas terminé." });
        if (doneFiles === 0) return setError({ message: "Ajoutez au moins un fichier." });
        return go(4);
      }
      if (type === "course") {
        if (lessons.length === 0) return setError({ message: "Ajoutez au moins une leçon." });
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
      const res = await finishProduct({ productId, description, publish: true });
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
    const res = await finishProduct({ productId, description, publish: false });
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
    return (
      <DoneScreen
        name={name}
        price={price ?? 0}
        currency={currency}
        coverUrl={coverUrl}
        type={type}
        productLink={productUrl(store.slug, productSlug)}
        checkoutLink={checkoutUrl(store.slug, productSlug)}
        onAnother={() => window.location.reload()}
      />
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

      <div key={step} className="flex flex-col gap-6 px-4 pt-6 pb-32 motion-safe:animate-slide-in lg:px-0 lg:pb-8">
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

            <div className="flex items-start gap-4">
              <label
                className={cn(
                  "pressable relative flex size-[104px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-card border border-dashed border-line-strong bg-sidebar text-ink-muted hover:border-brand hover:text-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                  coverUrl && "border-solid",
                  coverUploading && "pointer-events-none",
                )}
              >
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt="" className="absolute inset-0 size-full object-cover motion-safe:animate-fade-in" />
                ) : (
                  <>
                    <ImagePlus aria-hidden className="size-6" strokeWidth={1.7} />
                    <span className="text-xs font-semibold">Image</span>
                  </>
                )}
                {coverUploading ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-white/80">
                    <Loader2 aria-hidden className="size-6 animate-spin text-brand" />
                  </span>
                ) : null}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  aria-label={coverUrl ? "Changer l'image" : "Ajouter une image"}
                  onChange={(e) => {
                    void onCoverSelected(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <div className="flex min-w-0 flex-col gap-1 pt-1">
                <span className="text-sm font-medium">Image de couverture</span>
                <span className="text-[13px] leading-snug text-ink-muted">
                  Facultatif. Carrée de préférence : c&apos;est elle qui donne envie.
                </span>
                {coverUrl && !coverUploading ? (
                  <button
                    type="button"
                    onClick={() => setCoverUrl(null)}
                    className="pressable -ml-1 h-8 w-fit rounded-[8px] px-1 text-[13px] font-medium text-ink-muted hover:text-ink"
                  >
                    Retirer l&apos;image
                  </button>
                ) : null}
                {coverError ? (
                  <span role="alert" className="text-[13px] text-danger">
                    {coverError}
                  </span>
                ) : null}
              </div>
            </div>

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

            <div className="flex flex-col gap-2">
              <Field
                label="Prix"
                name="price"
                inputMode={currency === "XOF" || currency === "XAF" || currency === "GNF" ? "numeric" : "decimal"}
                placeholder="5 000"
                value={priceInput}
                onChange={(e) => setPriceInput(formatPriceTyping(e.target.value, currency))}
                error={fieldError("price")}
                hint={price === 0 ? "Produit gratuit : idéal pour se faire connaître." : undefined}
                suffix={currencySuffix(currency)}
                className="[&>div]:h-12"
              />
              {showCompare ? (
                <Field
                  label="Prix barré (avant réduction)"
                  name="compareAt"
                  inputMode="numeric"
                  placeholder="10 000"
                  value={compareInput}
                  onChange={(e) => setCompareInput(formatPriceTyping(e.target.value, currency))}
                  error={fieldError("compareAt")}
                  hint={
                    price && compareAt && compareAt > price
                      ? `Affiché « −${Math.round((1 - price / compareAt) * 100)} % » sur votre page.`
                      : "Doit être plus élevé que le prix."
                  }
                  suffix={currencySuffix(currency)}
                  className="motion-safe:animate-fade-in [&>div]:h-12"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCompare(true)}
                  className="pressable -ml-1 flex h-9 w-fit items-center gap-1.5 rounded-[8px] px-1 text-[13px] font-semibold text-brand-2 hover:bg-subtle"
                >
                  <Plus aria-hidden className="size-4" strokeWidth={2.4} />
                  Ajouter un prix barré (promo)
                </button>
              )}
            </div>

            <TextArea
              id="summary"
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
        {step === 3 && type === "file" ? (
          <>
            <StepTitle title="Ajoutez vos fichiers" subtitle="L'acheteur les reçoit par e-mail juste après le paiement." />
            <label className="pressable flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed border-line-strong bg-sidebar px-4 py-8 text-center hover:border-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
              <span className="flex size-12 items-center justify-center rounded-full bg-tint text-brand">
                <Upload aria-hidden className="size-5" strokeWidth={2} />
              </span>
              <span className="text-[15px] font-semibold">Choisir des fichiers</span>
              <span className="text-[13px] text-ink-muted">PDF, ZIP, MP3, vidéo… plusieurs à la fois.</span>
              <input type="file" multiple className="sr-only" onChange={(e) => {
                onFilesSelected(e.target.files);
                e.target.value = "";
              }} />
            </label>

            {files.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {files.map((f) => (
                  <FileRow
                    key={f.key}
                    item={f}
                    onRemove={() => void removeFile(f)}
                    onRetry={() => enqueue(f)}
                  />
                ))}
              </ul>
            ) : null}
          </>
        ) : null}

        {step === 3 && type === "course" ? (
          <>
            <StepTitle title="Ajoutez vos leçons" subtitle="Collez un lien YouTube ou Vimeo (non répertorié), ou écrivez la leçon." />

            {lessons.length > 0 ? (
              <ol className="flex flex-col gap-2">
                {lessons.map((l, i) => (
                  <li
                    key={l.id}
                    className="flex items-center gap-3 rounded-card border border-line-strong p-3 motion-safe:animate-rise"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-bold text-brand tabular-nums">
                      {i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[14px] font-semibold">{l.title}</span>
                      <span className="text-xs text-ink-muted">
                        {l.videoUrl ? "Vidéo" : null}
                        {l.videoUrl && l.hasText ? " · " : null}
                        {l.hasText ? "Texte" : null}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Supprimer la leçon ${l.title}`}
                      onClick={() => void onRemoveLesson(l.id)}
                      className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}

            {lessonOpen || lessons.length === 0 ? (
              <div className="flex flex-col gap-4 rounded-card border border-line-strong p-4 motion-safe:animate-fade-in">
                <span className="text-sm font-semibold">Leçon {lessons.length + 1}</span>
                <Field
                  label="Titre"
                  placeholder="Introduction : le matériel de base"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  error={fieldError("lessonTitle")}
                  maxLength={140}
                />
                <Field
                  label="Lien de la vidéo"
                  type="url"
                  inputMode="url"
                  placeholder="https://youtu.be/…"
                  value={lessonVideo}
                  onChange={(e) => setLessonVideo(e.target.value)}
                  error={fieldError("lessonVideo")}
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <TextArea
                  id="lesson-text"
                  label="Texte (facultatif)"
                  placeholder="Notes, liens, exercices…"
                  value={lessonText}
                  onChange={setLessonText}
                  rows={3}
                />
                <Button variant="primary" state={lessonState} onClick={() => void onAddLesson()}>
                  <Plus aria-hidden className="turn" strokeWidth={2.4} />
                  Ajouter la leçon
                </Button>
              </div>
            ) : (
              <Button variant="secondary" size="lg" onClick={() => setLessonOpen(true)}>
                <Plus aria-hidden className="turn" strokeWidth={2.4} />
                Ajouter une leçon
              </Button>
            )}
          </>
        ) : null}

        {step === 3 && type === "service" ? (
          <>
            <StepTitle title="Après le paiement" subtitle="Dites à l'acheteur comment profiter de votre service." />
            <TextArea
              id="instructions"
              label="Message envoyé à l'acheteur"
              placeholder="Merci ! Écrivez-moi sur WhatsApp avec votre reçu pour choisir la date de votre séance."
              value={instructions}
              onChange={setInstructions}
              max={2000}
              rows={4}
              error={fieldError("instructions")}
            />
            <Field
              label="Lien de contact ou de réservation (facultatif)"
              type="url"
              inputMode="url"
              placeholder="https://wa.me/22990000000"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              error={fieldError("externalUrl")}
              hint="WhatsApp, Calendly, Google Agenda… Affiché seulement après le paiement."
              autoCapitalize="none"
              spellCheck={false}
            />
          </>
        ) : null}

        {/* ——— 4. Vérification ——— */}
        {step === 4 && type ? (
          <>
            <StepTitle title="Dernière vérification" subtitle="Ajoutez une description, puis publiez." />
            <div className="flex gap-3.5 rounded-card border border-line-strong p-3.5">
              <div className="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-tint text-brand">
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt="" className="size-full object-cover" />
                ) : (
                  <TypeIcon aria-hidden className="size-8" strokeWidth={1.6} />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1 py-0.5">
                <span className="text-xs font-medium text-ink-muted">{PRODUCT_TYPES[type].label}</span>
                <strong className="line-clamp-2 text-[15px] leading-snug font-semibold">{name}</strong>
                <span className="flex items-baseline gap-2">
                  <span className="text-[15px] font-bold text-brand tabular-nums">
                    {price ? formatMoney(price, currency) : "Gratuit"}
                  </span>
                  {compareAt && price != null && compareAt > price ? (
                    <span className="text-[13px] text-ink-muted tabular-nums line-through">
                      {formatMoney(compareAt, currency)}
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-ink-muted">
                  {type === "file"
                    ? `${doneFiles} fichier${doneFiles > 1 ? "s" : ""}`
                    : type === "course"
                      ? `${lessons.length} leçon${lessons.length > 1 ? "s" : ""}`
                      : "Service"}
                </span>
              </div>
            </div>

            <TextArea
              id="description"
              label="Description (facultatif)"
              placeholder={"Ce que contient le produit, à qui il s'adresse, ce que l'acheteur va obtenir…"}
              value={description}
              onChange={setDescription}
              max={PRODUCT_DESCRIPTION_MAX}
              rows={6}
              error={fieldError("description")}
            />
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
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:static lg:z-auto lg:border-0 lg:bg-transparent">
            <div className="mx-auto flex w-full max-w-[560px] flex-col gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-0 lg:pb-0">
              <div className="flex gap-2.5">
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={pending}
                  onClick={() => go(((step as number) - 1) as Step)}
                >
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
                      coverUploading ||
                      (step === 3 && type === "file" && (uploadingFiles || doneFiles === 0)) ||
                      (step === 3 && type === "course" && lessons.length === 0)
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

function TextArea({
  id,
  label,
  value,
  onChange,
  placeholder,
  max,
  rows = 4,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  rows?: number;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full resize-none rounded-field border border-line-strong bg-white px-3 py-2.5 text-base leading-relaxed text-ink transition-colors placeholder:text-ink-muted hover:border-[#c9c9cd] focus:border-brand focus:outline-none focus-visible:outline-none aria-invalid:border-danger"
      />
      <div className="flex justify-between gap-3">
        {error ? (
          <span id={`${id}-error`} className="text-[13px] text-danger">
            {error}
          </span>
        ) : (
          <span />
        )}
        {max ? (
          <span className="shrink-0 text-xs text-ink-muted tabular-nums">
            {value.length}/{max}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Icône selon le type de fichier. */
function FileTypeIcon({ mime }: { mime: string }) {
  const props = { "aria-hidden": true, className: "size-5", strokeWidth: 1.8 } as const;
  if (mime === "application/pdf" || mime.startsWith("text/")) return <FileText {...props} />;
  if (mime.includes("zip") || mime.includes("compressed") || mime.includes("rar")) return <FileArchive {...props} />;
  if (mime.startsWith("audio/")) return <FileAudio {...props} />;
  if (mime.startsWith("video/")) return <FileVideo {...props} />;
  return <FileIcon {...props} />;
}

function FileRow({ item, onRemove, onRetry }: { item: UploadItem; onRemove: () => void; onRetry: () => void }) {
  const pct = Math.round(item.progress * 100);
  return (
    <li className="flex flex-col gap-2 rounded-card border border-line-strong p-3 motion-safe:animate-rise">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-300",
            item.status === "done" ? "bg-accent text-accent-ink" : item.status === "error" ? "bg-danger-bg text-danger" : "bg-tint text-brand",
          )}
        >
          {item.status === "done" ? <DrawnCheck size={18} /> : <FileTypeIcon mime={item.mime} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[14px] font-semibold">{item.name}</span>
          <span className={cn("text-xs tabular-nums", item.status === "error" ? "text-danger" : "text-ink-muted")}>
            {item.status === "error"
              ? item.error
              : item.status === "uploading"
                ? `${pct} % · ${formatBytes(item.size)}`
                : item.status === "queued"
                  ? `En attente · ${formatBytes(item.size)}`
                  : formatBytes(item.size)}
          </span>
        </span>
        {item.status === "error" && item.file ? (
          <button
            type="button"
            aria-label="Réessayer"
            onClick={onRetry}
            className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle"
          >
            <RotateCw aria-hidden className="size-[18px]" strokeWidth={2} />
          </button>
        ) : null}
        {item.status !== "uploading" ? (
          <button
            type="button"
            aria-label={`Retirer ${item.name}`}
            onClick={onRemove}
            className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-danger-bg hover:text-danger"
          >
            <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
          </button>
        ) : null}
      </div>
      {item.status === "uploading" || item.status === "queued" ? (
        <div
          role="progressbar"
          aria-label={`Envoi de ${item.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full origin-left rounded-full bg-accent transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${item.progress})` }}
          />
        </div>
      ) : null}
    </li>
  );
}

function LinkCard({
  icon,
  title,
  description,
  url,
  shareText,
  highlight,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  url: string;
  shareText: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-card border p-4 motion-safe:animate-rise",
        highlight ? "border-brand bg-tint/50" : "border-line-strong",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px]",
            highlight ? "bg-brand text-white" : "bg-tint text-brand",
          )}
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{title}</span>
          <span className="text-[13px] leading-snug text-ink-muted">{description}</span>
        </div>
      </div>
      <div className="truncate rounded-field border border-line-strong bg-white px-3 py-2.5 text-[14px] font-medium select-all">
        {displayUrl(url)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CopyButton value={url} label="Copier" variant={highlight ? "primary" : "secondary"} />
        <ShareButton url={url} text={shareText} />
      </div>
    </div>
  );
}

function DoneScreen({
  name,
  price,
  currency,
  coverUrl,
  type,
  productLink,
  checkoutLink,
  onAnother,
}: {
  name: string;
  price: number;
  currency: string;
  coverUrl: string | null;
  type: ProductType;
  productLink: string;
  checkoutLink: string;
  onAnother: () => void;
}) {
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
          <span className="text-[13px] font-semibold text-brand tabular-nums">
            {price ? formatMoney(price, currency) : "Gratuit"}
          </span>
        </div>
      </div>

      <LinkCard
        highlight
        icon={<Link2 aria-hidden className="size-5" strokeWidth={2} />}
        title="Lien de paiement"
        description="L'acheteur arrive directement sur le paiement. Idéal sur WhatsApp, dans vos statuts et vos pubs."
        url={checkoutLink}
        shareText={`${name} : payez ici en Mobile Money ou par carte 👉`}
      />
      <LinkCard
        icon={<TypeIcon aria-hidden className="size-5" strokeWidth={1.9} />}
        title="Page du produit"
        description="Présente votre produit : image, description, prix. Idéale pour votre bio et vos publications."
        url={productLink}
        shareText={`Découvrez ${name} 👉`}
      />

      <div className="flex flex-col gap-2.5 pt-2">
        <Button variant="secondary" size="lg" onClick={onAnother}>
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
