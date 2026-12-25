"use client";

import { ArrowLeft, Banknote, ChevronRight, CircleCheck, CircleDashed, ExternalLink, FileText, Info, ListChecks, PenLine, PlayCircle, Trash2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, buttonClasses, IconButton, iconButtonClasses, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { productUrl } from "@/lib/links";
import { formatBytes, isEmptyRichText, parsePrice, priceToInput, PRODUCT_NAME_MAX, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { useErrorFocus } from "@/lib/use-error-focus";
import { useUnsavedWarning } from "@/lib/use-unsaved-warning";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager, type ExistingFile, type FileStatus } from "../_components/file-manager";
import { LessonManager } from "../_components/lesson-manager";
import { PageBgPicker } from "../_components/page-bg-picker";
import { PriceFields } from "../_components/price-fields";
import { PriceLine, ProductThumb } from "../_components/product-bits";
import { ShareLinksButton } from "../_components/product-links";
import { PreviewButton, PreviewPanel, type PreviewPart, type PreviewStore, type ProductDraft } from "../_components/product-preview";
import { archiveProduct, updateProduct, type LessonRow } from "../actions";

type Status = "published" | "draft";

export type EditableProduct = {
  id: string;
  type: ProductType;
  status: Status;
  name: string;
  slug: string;
  summary: string;
  description: string;
  coverUrl: string | null;
  base: number;
  promo: number | null;
  externalUrl: string;
  instructions: string;
  pageBg: string | null;
  files: ExistingFile[];
  lessons: LessonRow[];
};

type EditorProps = { product: EditableProduct; store: PreviewStore & { id: string; slug: string; currency: string } };

/** Ce qui s'enregistre avec le bouton ; fichiers et leçons s'enregistrent au fur et à mesure. */
type Values = {
  name: string;
  base: string;
  promo: string;
  summary: string;
  coverUrl: string | null;
  description: string;
  externalUrl: string;
  instructions: string;
  pageBg: string | null;
};

type FormError = { message: string; field?: string };
type SectionKey = "infos" | "prix" | "contenu" | "page" | "instructions";
type Section = {
  key: SectionKey;
  label: string;
  title: string;
  hint: string;
  icon: LucideIcon;
  /** Endroit de la page de vente que cette partie remplit. */
  part: PreviewPart;
  /** Champs dont l'erreur s'affiche ici. */
  fields: string[];
};

const LIST_HREF = "/dashboard/produits";

function sectionsOf(type: ProductType): Section[] {
  const content: Section[] =
    type === "service"
      ? []
      : [
          type === "file"
            ? { key: "contenu", label: "Fichiers", title: "Vos fichiers", hint: "L'acheteur les télécharge juste après le paiement. Chaque changement est enregistré aussitôt.", icon: FileText, part: "included", fields: ["content"] }
            : { key: "contenu", label: "Leçons", title: "Vos leçons", hint: "L'acheteur les ouvre juste après le paiement. Chaque changement est enregistré aussitôt.", icon: PlayCircle, part: "included", fields: ["content"] },
        ];
  return [
    { key: "infos", label: "Informations", title: "Les infos essentielles", hint: "Ce que l'acheteur voit en premier.", icon: Info, part: "top", fields: ["name", "summary"] },
    { key: "prix", label: "Prix", title: "Le prix", hint: "S'il y a un prix promo, c'est lui que l'acheteur paie.", icon: Banknote, part: "top", fields: ["base", "promo"] },
    ...content,
    { key: "page", label: "Description", title: "Votre page produit", hint: "Racontez ce que l'acheteur va obtenir\u00a0: c'est ce qui fait vendre.", icon: PenLine, part: "description", fields: ["description"] },
    { key: "instructions", label: "Après l'achat", title: "Après l'achat", hint: "Ce que l'acheteur lit juste après avoir payé.", icon: ListChecks, part: "top", fields: ["instructions", "externalUrl"] },
  ];
}

/** Ancien format des instructions (texte simple) : converti en paragraphes pour l'éditeur. */
function toHtml(text: string) {
  if (!text || /<[a-z][\s\S]*>/i.test(text)) return text;
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Texte brut d'un HTML, pour les résumés. */
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const count = (n: number, one: string) => `${n} ${one}${n > 1 ? "s" : ""}`;

/**
 * Modification d'un produit.
 * Téléphone : vue d'ensemble, puis chaque partie en plein écran.
 * Ordinateur : parties à gauche, formulaire au centre, aperçu à droite.
 */
export function ProductEditor(props: EditorProps) {
  // Next garde les pages quittées en mémoire : une nouvelle visite repart des données enregistrées.
  const { bfcacheId } = useRouter();
  return <Editor key={bfcacheId} {...props} />;
}

function Editor({ product, store }: EditorProps) {
  const router = useRouter();
  const form = useRef<HTMLElement>(null);
  const deleteSheet = useRef<HTMLDialogElement>(null);
  const leaveSheet = useRef<HTMLDialogElement>(null);
  const { currency } = store;

  const [values, setValues] = useState<Values>(() => ({
    name: product.name,
    base: priceToInput(product.base, currency),
    promo: priceToInput(product.promo, currency),
    summary: product.summary,
    coverUrl: product.coverUrl,
    description: product.description,
    externalUrl: product.externalUrl,
    instructions: toHtml(product.instructions),
    pageBg: product.pageBg,
  }));
  const [saved, setSaved] = useState(values);
  const [slug, setSlug] = useState(product.slug);
  const [status, setStatus] = useState(product.status);
  const [content, setContent] = useState<FileStatus>({ files: product.files, busy: false });
  const [lessons, setLessons] = useState(product.lessons);

  const [error, setError] = useState<FormError>();
  const [saveState, setSaveState] = useState<ButtonState>("idle");
  const [leaveState, setLeaveState] = useState<ButtonState>("idle");
  const [deleteState, setDeleteState] = useState<ButtonState>("idle");
  const [statusBusy, setStatusBusy] = useState(false);

  const dirty = (Object.keys(values) as (keyof Values)[]).some((k) => values[k] !== saved[k]);
  const published = status === "published";
  const base = parsePrice(values.base, currency);
  const promo = parsePrice(values.promo, currency);
  const isEmptyContent = product.type === "file" ? content.files.length === 0 : product.type === "course" ? lessons.length === 0 : false;

  const set =
    <K extends keyof Values>(key: K) =>
    (value: Values[K]) => {
      setValues((v) => ({ ...v, [key]: value }));
      setError(undefined);
    };
  /** Fichiers ou leçons modifiés : le message « ajoutez au moins… » n'a plus lieu d'être. */
  const onContent =
    <T,>(change: (value: T) => void) =>
    (value: T) => {
      change(value);
      setError(undefined);
    };
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  useErrorFocus(form, error);

  useUnsavedWarning(dirty);

  /* ─── Parties : dans l'adresse (« #prix »), pour que « retour » sur le téléphone ramène à la vue d'ensemble ───
     Après un « # » et non un « ? » : le serveur croirait à une autre page, et Next finirait par tout
     recharger au premier enregistrement, saisie comprise. */
  const sections = sectionsOf(product.type);
  const path = usePathname();
  const [shown, setShown] = useState("");
  /** Partie ouverte ; sur téléphone, sans partie dans l'adresse, c'est la vue d'ensemble. */
  const section = sections.find((s) => s.key === shown);
  const current = section ?? sections[0];
  /** La partie a été ouverte depuis la vue d'ensemble : elle est juste derrière dans l'historique. */
  const opened = useRef(false);

  useEffect(() => {
    const read = () => {
      if (window.location.pathname === path) setShown(window.location.hash.slice(1));
    };
    // Page rechargée sur une partie ouverte.
    const first = requestAnimationFrame(read);
    window.addEventListener("popstate", read);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("popstate", read);
    };
  }, [path]);

  function open(key: SectionKey) {
    if (key === shown) return;
    setError(undefined);
    setShown(key);
    const phone = !window.matchMedia("(min-width: 1024px)").matches;
    if (phone && !section) {
      opened.current = true;
      window.history.pushState(null, "", `#${key}`);
    } else window.history.replaceState(null, "", `#${key}`);
    window.scrollTo({ top: 0 });
  }

  function close() {
    setError(undefined);
    if (opened.current) window.history.back();
    else {
      setShown("");
      window.history.replaceState(null, "", path);
    }
    opened.current = false;
  }

  /* ─── Enregistrement ─────────────────────────────────────────────────── */
  function refuse(next: FormError) {
    const target = next.field ? sections.find((s) => s.fields.includes(next.field!)) : undefined;
    if (target) open(target.key);
    setError(next);
    return false;
  }

  /** Enregistre tout le produit (le serveur contrôle chaque champ) ; false : refusé, l'erreur est affichée. */
  async function save(nextStatus = status): Promise<boolean> {
    setError(undefined);
    if (content.busy) return refuse({ message: "Patientez\u00a0: l'envoi des fichiers n'est pas terminé." });
    if (values.promo && (promo == null || base == null || promo >= base)) return refuse({ message: "Plus bas que le prix de base.", field: "promo" });
    const answer = updateProduct({
      productId: product.id,
      name: values.name,
      basePrice: base,
      promoPrice: promo,
      summary: values.summary,
      coverUrl: values.coverUrl,
      description: values.description,
      externalUrl: values.externalUrl,
      instructions: values.instructions,
      pageBgColor: values.pageBg,
      status: nextStatus,
    });
    const res = await callAction(answer);
    if (!res.ok) return refuse({ message: res.error, field: res.field });
    setSaved(values);
    setSlug(res.data.slug);
    setStatus(res.data.status);
    return true;
  }

  async function onSave() {
    if (saveState !== "idle") return;
    if (!dirty) return close();
    setSaveState("loading");
    if (!(await save())) return setSaveState("idle");
    setSaveState("success");
    // Laisse la coche se dessiner, puis le téléphone revient à la vue d'ensemble.
    setTimeout(() => {
      setSaveState("idle");
      if (section && !window.matchMedia("(min-width: 1024px)").matches) close();
    }, 700);
  }

  async function changeStatus(next: Status) {
    if (next === status || statusBusy) return;
    setStatusBusy(true);
    setStatus(next);
    if (!(await save(next))) setStatus(status);
    setStatusBusy(false);
  }

  async function saveAndLeave() {
    setLeaveState("loading");
    if (await save()) return router.push(LIST_HREF);
    setLeaveState("idle");
    leaveSheet.current?.close();
  }

  async function onDelete() {
    setDeleteState("loading");
    const res = await callAction(archiveProduct({ productId: product.id }));
    if (!res.ok) {
      setDeleteState("idle");
      deleteSheet.current?.close();
      return refuse({ message: res.error });
    }
    setDeleteState("success");
    setTimeout(() => router.push(LIST_HREF), 450);
  }

  /* ─── Affichage ──────────────────────────────────────────────────────── */
  const draft: ProductDraft = {
    type: product.type,
    name: values.name,
    summary: values.summary,
    coverUrl: values.coverUrl,
    base,
    promo,
    currency,
    description: values.description,
    files: content.files,
    lessons,
    pageBg: values.pageBg,
  };
  const preview = { store, draft, part: current.part };
  // « content » : fichiers ou leçons manquants, sans champ précis à signaler.
  const alert = error && (!error.field || error.field === "content") ? <FormAlert>{error.message}</FormAlert> : null;
  const share = { storeSlug: store.slug, productSlug: slug, name: saved.name };
  const saveButton = (className: string) => (
    <Button className={className} state={saveState} onClick={() => void onSave()}>
      Enregistrer
    </Button>
  );
  const statusToggle = (className: string) => <StatusToggle value={status} busy={statusBusy} onChange={(s) => void changeStatus(s)} className={className} />;

  return (
    <div className={cn("flex min-h-dvh flex-col lg:bg-canvas", section ? "bg-white" : "bg-canvas")}>
      <header className={cn("sticky top-0 z-20 lg:bg-canvas", section ? "bg-white" : "bg-canvas")}>
        <div className="mx-auto flex w-full max-w-[640px] items-center gap-3 px-4 py-3 sm:px-6 lg:max-w-[1440px] lg:gap-2.5 lg:py-[18px]">
          {section ? (
            <IconButton label="Retour au produit" className="size-[46px] lg:hidden" onClick={close}>
              <ArrowLeft aria-hidden strokeWidth={2} />
            </IconButton>
          ) : null}
          <Link
            href={LIST_HREF}
            aria-label="Retour aux produits"
            title="Retour aux produits"
            className={iconButtonClasses(cn("size-[46px] lg:mr-1 lg:size-12", section && "max-lg:hidden"))}
            onNavigate={(e) => {
              if (!dirty) return;
              e.preventDefault();
              leaveSheet.current?.showModal();
            }}
          >
            <ArrowLeft aria-hidden strokeWidth={2} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate text-base leading-snug font-semibold tracking-[-0.02em] lg:text-lg">
              {section ? <span className="lg:hidden">{section.label}</span> : null}
              <span className={cn(section && "max-lg:hidden")}>{saved.name}</span>
            </h1>
            <span className="truncate text-[13px] leading-snug text-ink-muted">
              {section ? <span className="lg:hidden">{saved.name}</span> : null}
              <span className={cn(section && "max-lg:hidden")}>{PRODUCT_TYPES[product.type].label}</span>
            </span>
          </div>

          {section && section.key !== "instructions" ? <PreviewButton {...preview} className="lg:hidden" /> : null}
          {published && !section ? <ShareLinksButton {...share} iconOnly className="size-[46px] lg:hidden" /> : null}

          <div className="flex shrink-0 items-center gap-2.5 max-lg:hidden">
            {statusToggle("")}
            <PreviewButton {...preview} className="h-12 xl:hidden" />
            {published ? (
              <>
                <a href={productUrl(store.slug, slug)} target="_blank" rel="noopener noreferrer" aria-label="Voir la page du produit" title="Voir la page du produit" className={iconButtonClasses()}>
                  <ExternalLink aria-hidden strokeWidth={1.9} />
                </a>
                <ShareLinksButton {...share} />
              </>
            ) : null}
            <Button state={saveState} disabled={!dirty && saveState === "idle"} onClick={() => void onSave()}>
              Enregistrer
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 pt-1 pb-32 sm:px-6 lg:grid lg:max-w-[1440px] lg:grid-cols-[208px_minmax(0,1fr)] lg:items-start lg:gap-4 lg:pt-0 lg:pb-[22px] xl:grid-cols-[208px_minmax(0,1fr)_minmax(364px,0.62fr)]">
        <nav aria-label="Parties du produit" className="sticky top-[84px] flex flex-col gap-1 max-lg:hidden">
          {sections.map((s) => {
            const active = s.key === current.key;
            return (
              <button
                key={s.key}
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => open(s.key)}
                className={cn(
                  "pressable flex h-11 items-center gap-3 rounded-[15px] px-3.5 text-left text-[14.5px] font-semibold",
                  active ? "bg-dark text-white" : "text-ink-soft hover:bg-tint-strong/60 hover:text-ink",
                )}
              >
                <s.icon aria-hidden className="size-5" strokeWidth={1.8} />
                {s.label}
              </button>
            );
          })}
          <span aria-hidden className="mx-3.5 my-2 h-px bg-line-strong" />
          <button
            type="button"
            onClick={() => deleteSheet.current?.showModal()}
            className="pressable flex h-11 items-center gap-3 rounded-[15px] px-3.5 text-left text-[14.5px] font-semibold text-danger hover:bg-danger-bg"
          >
            <Trash2 aria-hidden className="size-5" strokeWidth={1.8} />
            Supprimer
          </button>
        </nav>

        {/* Téléphone : vue d'ensemble */}
        <div className={cn("flex flex-col gap-3 lg:hidden", section && "hidden")}>
          {section ? null : alert}
          <section aria-label="Produit" className="flex flex-col gap-4 rounded-card border border-line-strong bg-white p-4">
            <div className="flex items-center gap-3.5">
              <ProductThumb coverUrl={values.coverUrl} type={product.type} className="size-[72px] rounded-[20px]" />
              <div className="flex min-w-0 flex-col gap-1">
                <strong className="line-clamp-2 text-[17px] leading-snug font-semibold tracking-[-0.02em] break-words">{values.name}</strong>
                <PriceLine base={base} promo={promo} currency={currency} className="text-[15px]" />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {statusToggle("grid grid-cols-2")}
              <p className="px-1 text-sm text-ink-muted">{published ? "Visible dans votre boutique, prêt à être acheté." : "Caché\u00a0: personne ne peut l'acheter."}</p>
            </div>
            {published ? (
              <a href={productUrl(store.slug, slug)} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary" })}>
                <ExternalLink aria-hidden strokeWidth={1.9} />
                Voir la page du produit
              </a>
            ) : null}
          </section>

          <nav aria-label="Parties du produit" className="flex flex-col rounded-card border border-line-strong bg-white p-1.5">
            {sections.map((s) => (
              <button key={s.key} type="button" onClick={() => open(s.key)} className="pressable flex items-center gap-3.5 rounded-[18px] p-2.5 text-left hover:bg-canvas">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-brand">
                  <s.icon aria-hidden className="size-[21px]" strokeWidth={1.8} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15.5px] font-semibold tracking-[-0.015em]">{s.label}</span>
                  <span className={cn("truncate text-sm", s.key === "contenu" && isEmptyContent ? "font-medium text-warning" : "text-ink-muted")}>{summaryOf(s.key)}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={2} />
              </button>
            ))}
          </nav>

          <Button variant="ghost" className="text-danger hover:bg-danger-bg hover:text-danger" onClick={() => deleteSheet.current?.showModal()}>
            <Trash2 aria-hidden strokeWidth={1.9} />
            Supprimer le produit
          </Button>
        </div>

        <section
          ref={form}
          aria-label={current.title}
          className={cn("lg:min-h-[min(800px,calc(100dvh-106px))] lg:rounded-panel lg:border lg:border-line-strong lg:bg-white lg:px-9 lg:pt-8 lg:pb-9", !section && "max-lg:hidden")}
        >
          <div className="flex flex-col gap-1 pb-6">
            <h2 className="text-[26px] leading-tight font-semibold tracking-[-0.035em] text-balance">{current.title}</h2>
            <p className="text-base text-pretty text-ink-muted">{current.hint}</p>
          </div>
          <div className="flex flex-col gap-6">
            {alert}
            {current.key === "contenu" ? null : (
              <div key={current.key} className="flex flex-col gap-6 motion-safe:animate-fade-in">
                {fieldsOf(current.key)}
              </div>
            )}
            {/* Fichiers et leçons restent en place d'une partie à l'autre : un envoi en cours continue. */}
            <div hidden={current.key !== "contenu"}>
              {product.type === "file" ? <FileManager storeId={store.id} productId={product.id} initial={product.files} onStatus={onContent(setContent)} /> : null}
              {product.type === "course" ? <LessonManager productId={product.id} initial={product.lessons} onChange={onContent(setLessons)} /> : null}
            </div>
          </div>
        </section>

        <PreviewPanel {...preview} className="sticky top-[84px] h-[calc(100dvh-106px)] max-h-[800px] min-h-[460px] max-xl:hidden" />
      </main>

      {/* Téléphone : action de la partie ouverte, ou modifications restées en attente. */}
      {section || dirty ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-white lg:hidden">
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6">
            {section ? null : <p className="text-center text-sm font-medium text-ink-soft">Modifications pas encore enregistrées</p>}
            {section?.key === "contenu" ? (
              <Button variant="secondary" size="lg" onClick={close} disabled={content.busy}>
                {content.busy ? "Envoi en cours…" : "Terminé"}
              </Button>
            ) : (
              saveButton("h-[54px] text-base")
            )}
          </div>
        </div>
      ) : null}

      <Sheet ref={deleteSheet} title="Supprimer ce produit&nbsp;?" description={saved.name}>
        <SheetText>Il ne sera plus visible ni achetable. Les clients qui l&apos;ont déjà acheté gardent leur accès.</SheetText>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" size="lg" disabled={deleteState !== "idle"} onClick={() => deleteSheet.current?.close()}>
            Annuler
          </Button>
          <Button variant="danger" size="lg" state={deleteState} onClick={() => void onDelete()}>
            Supprimer
          </Button>
        </div>
      </Sheet>

      <Sheet ref={leaveSheet} title="Enregistrer avant de quitter&nbsp;?" description="Vos dernières modifications ne sont pas encore enregistrées.">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Button size="lg" className="sm:order-2" state={leaveState} onClick={() => void saveAndLeave()}>
            Enregistrer
          </Button>
          <Button variant="secondary" size="lg" disabled={leaveState !== "idle"} onClick={() => router.push(LIST_HREF)}>
            Quitter sans enregistrer
          </Button>
        </div>
      </Sheet>
    </div>
  );

  /** Une ligne sous le nom de chaque partie, dans la vue d'ensemble. */
  function summaryOf(key: SectionKey): string {
    if (key === "infos") return values.summary.trim() || (values.coverUrl ? "Résumé à ajouter" : "Image et résumé à ajouter");
    if (key === "prix") {
      if (base == null) return "À indiquer";
      const hasPromo = promo != null && promo < base;
      const paid = hasPromo ? promo : base;
      return `${paid ? formatMoney(paid, currency) : "Gratuit"}${hasPromo ? ` au lieu de ${formatMoney(base, currency)}` : ""}`;
    }
    if (key === "contenu") {
      if (isEmptyContent) return product.type === "file" ? "Aucun fichier pour l'instant" : "Aucune leçon pour l'instant";
      if (product.type === "course") return count(lessons.length, "leçon");
      return `${count(content.files.length, "fichier")}, ${formatBytes(content.files.reduce((sum, f) => sum + f.size, 0))}`;
    }
    if (key === "page") return isEmptyRichText(values.description) ? "Donnez envie d'acheter" : plain(values.description) || "Images et vidéos";
    return isEmptyRichText(values.instructions) ? "Message, lien, conseils…" : plain(values.instructions) || "Images";
  }

  /** Champs d'une partie (fichiers et leçons sont affichés à part). */
  function fieldsOf(key: SectionKey): ReactNode {
    if (key === "infos")
      return (
        <>
          <CoverPicker storeId={store.id} value={values.coverUrl} onChange={set("coverUrl")} />
          <Field label="Nom du produit" name="name" value={values.name} onChange={(e) => set("name")(e.target.value)} error={fieldError("name")} maxLength={PRODUCT_NAME_MAX} />
          <TextArea label="Résumé en une phrase" optional value={values.summary} onChange={set("summary")} max={PRODUCT_SUMMARY_MAX} rows={3} error={fieldError("summary")} />
        </>
      );
    if (key === "prix")
      return (
        <PriceFields
          currency={currency}
          base={values.base}
          onBase={set("base")}
          promo={values.promo}
          onPromo={set("promo")}
          errors={{ base: fieldError("base"), promo: fieldError("promo") }}
        />
      );
    if (key === "page")
      return (
        <>
          <RichEditor
            label="Description"
            value={values.description}
            onChange={set("description")}
            storeId={store.id}
            placeholder="Présentez votre produit : ce qu'il contient, à qui il s'adresse, ce que l'acheteur va obtenir…"
            stickyTopClass="top-[69px] lg:top-[83px]"
            error={fieldError("description")}
          />
          <PageBgPicker value={values.pageBg} storeBg={store.bgColor} onChange={set("pageBg")} />
        </>
      );
    if (key === "instructions")
      return (
        <>
          <RichEditor
            label="Message affiché après le paiement"
            optional={product.type !== "service"}
            value={values.instructions}
            onChange={set("instructions")}
            storeId={store.id}
            placeholder="Merci pour votre achat ! Rejoignez le groupe WhatsApp…"
            stickyTopClass="top-[69px] lg:top-[83px]"
            error={fieldError("instructions")}
          />
          <Field
            label="Lien de contact"
            optional
            type="url"
            inputMode="url"
            placeholder="https://wa.me/22990000000"
            value={values.externalUrl}
            onChange={(e) => set("externalUrl")(e.target.value)}
            error={fieldError("externalUrl")}
            hint="WhatsApp, Telegram, Calendly… Il devient un bouton «&nbsp;Contacter le vendeur&nbsp;» après le paiement."
            autoCapitalize="none"
            spellCheck={false}
          />
        </>
      );
    return null;
  }
}

const STATUS_OPTIONS = [
  { value: "published", label: "En ligne", icon: CircleCheck, active: "bg-accent text-accent-ink" },
  { value: "draft", label: "Brouillon", icon: CircleDashed, active: "bg-dark text-white" },
] as const;

/** En ligne ou brouillon : appliqué tout de suite. */
function StatusToggle({ value, busy, onChange, className }: { value: Status; busy: boolean; onChange: (s: Status) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Visibilité" aria-busy={busy || undefined} className={cn("inline-flex gap-0.5 rounded-full bg-tint-strong/60 p-1", className)}>
      {STATUS_OPTIONS.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "pressable flex h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap",
              active ? o.active : "text-ink-soft hover:bg-white hover:text-ink",
              busy && "pointer-events-none",
              busy && active && "motion-safe:animate-pulse",
            )}
          >
            <o.icon aria-hidden className="size-4" strokeWidth={2.2} />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
