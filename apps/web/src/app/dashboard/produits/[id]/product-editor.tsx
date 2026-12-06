"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  ChevronRight,
  ExternalLink,
  FileText,
  ImageIcon,
  Link2,
  PenLine,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { displayUrl, productUrl } from "@/lib/links";
import { isEmptyRichText, parsePrice, priceToInput, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager, type ExistingFile } from "../_components/file-manager";
import { LessonManager } from "../_components/lesson-manager";
import { PriceFields } from "../_components/price-fields";
import { PriceLine, ServiceFields } from "../_components/product-bits";
import { ProductLinks, ShareLinksButton } from "../_components/product-links";
import { archiveProduct, updateProduct, type LessonRow } from "../actions";

export type EditableProduct = {
  id: string;
  type: ProductType;
  status: "published" | "draft";
  name: string;
  slug: string;
  summary: string;
  description: string;
  coverUrl: string | null;
  base: number;
  promo: number | null;
  externalUrl: string;
  instructions: string;
  files: ExistingFile[];
  lessons: LessonRow[];
};

type FormError = { message: string; field?: string };
type SectionKey = "infos" | "contenu" | "page" | "liens";

const SECTION_TITLES: Record<SectionKey, string> = {
  infos: "Infos et prix",
  contenu: "Contenu livré",
  page: "Page produit",
  liens: "Liens de partage",
};

/** Texte brut d'une description HTML, pour l'aperçu de la carte. */
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Modification d'un produit en cartes (bento) : la vue d'ensemble tient sur un écran,
 * chaque carte ouvre sa partie en plein écran. Le bouton retour du téléphone revient aux cartes.
 */
export function ProductEditor({ product, store }: { product: EditableProduct; store: { id: string; slug: string; currency: string } }) {
  const router = useRouter();
  const currency = store.currency;

  const [section, setSection] = useState<SectionKey | null>(null);
  const [status, setStatus] = useState(product.status);
  const [slug, setSlug] = useState(product.slug);
  const [name, setName] = useState(product.name);
  const [baseInput, setBaseInput] = useState(priceToInput(product.base, currency));
  const [promoInput, setPromoInput] = useState(priceToInput(product.promo, currency));
  const [showPromo, setShowPromo] = useState(product.promo != null);
  const [summary, setSummary] = useState(product.summary);
  const [coverUrl, setCoverUrl] = useState(product.coverUrl);
  const [description, setDescription] = useState(product.description);
  const [externalUrl, setExternalUrl] = useState(product.externalUrl);
  const [instructions, setInstructions] = useState(product.instructions);
  const [fileStatus, setFileStatus] = useState({ done: product.files.length, busy: false });
  const [lessonCount, setLessonCount] = useState(product.lessons.length);

  const [error, setError] = useState<FormError>();
  const [saveState, setSaveState] = useState<ButtonState>("idle");
  const [statusBusy, setStatusBusy] = useState(false);
  const [deleteState, setDeleteState] = useState<ButtonState>("idle");
  const confirmDialog = useRef<HTMLDialogElement>(null);

  const base = parsePrice(baseInput, currency);
  const promo = showPromo ? parsePrice(promoInput, currency) : null;
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  const onFileStatus = useCallback((s: { done: number; busy: boolean }) => setFileStatus(s), []);
  const onLessonCount = useCallback((n: number) => setLessonCount(n), []);

  // Section dans l'adresse (?partie=…) : le retour du téléphone ramène aux cartes.
  useEffect(() => {
    const read = () => {
      const p = new URLSearchParams(window.location.search).get("partie");
      setSection(p && p in SECTION_TITLES ? (p as SectionKey) : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  function open(next: SectionKey) {
    setError(undefined);
    window.history.pushState(null, "", `?partie=${next}`);
    setSection(next);
    window.scrollTo({ top: 0 });
  }
  function close() {
    setError(undefined);
    if (new URLSearchParams(window.location.search).get("partie")) window.history.back();
    else setSection(null);
  }

  /** Enregistre tout le produit (le serveur revalide chaque champ). */
  async function save(nextStatus = status): Promise<boolean> {
    setError(undefined);
    if (fileStatus.busy) {
      setError({ message: "Patientez : l'envoi des fichiers n'est pas terminé." });
      return false;
    }
    if (showPromo && promoInput && (promo == null || base == null || promo >= base)) {
      setError({ message: "Le prix promotionnel doit être plus bas que le prix de base.", field: "promo" });
      return false;
    }
    const res = await updateProduct({
      productId: product.id,
      name,
      basePrice: base,
      promoPrice: promo,
      summary,
      coverUrl,
      description,
      externalUrl,
      instructions,
      status: nextStatus,
    });
    if (!res.ok) {
      setError({ message: res.error, field: res.field });
      return false;
    }
    setSlug(res.data.slug);
    setStatus(res.data.status);
    router.refresh();
    return true;
  }

  async function saveSection() {
    if (saveState !== "idle") return;
    setSaveState("loading");
    const ok = await save();
    if (!ok) {
      setSaveState("idle");
      document.querySelector("[aria-invalid=true]")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setSaveState("success");
    setTimeout(() => {
      setSaveState("idle");
      close();
    }, 650);
  }

  async function toggleStatus(next: "published" | "draft") {
    if (next === status || statusBusy) return;
    setStatusBusy(true);
    const previous = status;
    setStatus(next);
    const ok = await save(next);
    if (!ok) setStatus(previous);
    setStatusBusy(false);
  }

  async function onDelete() {
    setDeleteState("loading");
    const res = await archiveProduct({ productId: product.id });
    if (!res.ok) {
      setDeleteState("idle");
      confirmDialog.current?.close();
      return setError({ message: res.error });
    }
    setDeleteState("success");
    await new Promise((r) => setTimeout(r, 450));
    router.push("/dashboard/produits");
  }

  const published = status === "published";
  const ContentIcon = product.type === "file" ? FileText : product.type === "course" ? PlayCircle : CalendarCheck;
  const contentSummary =
    product.type === "file"
      ? `${fileStatus.done} fichier${fileStatus.done > 1 ? "s" : ""}`
      : product.type === "course"
        ? `${lessonCount} leçon${lessonCount > 1 ? "s" : ""}`
        : instructions.trim()
          ? "Message prêt"
          : "Message à écrire";
  const descriptionText = plain(description);

  /* ─── Partie ouverte ──────────────────────────────────────────────────── */
  if (section) {
    const immediate = section === "liens" || (section === "contenu" && product.type !== "service");
    return (
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-2 border-b border-line bg-white/95 px-2 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:px-0">
          <button
            type="button"
            onClick={close}
            aria-label="Retour aux cartes du produit"
            className="pressable flex size-11 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-[15px] font-bold">{SECTION_TITLES[section]}</span>
            <span className="truncate text-xs text-ink-muted">{name || "Produit"}</span>
          </div>
        </header>

        <div className="flex flex-col gap-4 px-4 pt-4 pb-32 motion-safe:animate-slide-in lg:px-0 lg:pb-8">
          {section === "infos" ? (
            <>
              <CoverPicker storeId={store.id} value={coverUrl} onChange={setCoverUrl} />
              <Field label="Nom du produit" value={name} onChange={(e) => setName(e.target.value)} error={fieldError("name")} maxLength={140} className="[&_input]:h-12" />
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
              <TextArea label="Résumé en une phrase" value={summary} onChange={setSummary} max={PRODUCT_SUMMARY_MAX} rows={3} error={fieldError("summary")} />
            </>
          ) : null}

          {section === "contenu" ? (
            product.type === "file" ? (
              <>
                <p className="text-[13px] text-ink-muted">Ajoutés ou retirés tout de suite, sans bouton Enregistrer.</p>
                <FileManager storeId={store.id} productId={product.id} initial={product.files} onStatus={onFileStatus} />
              </>
            ) : product.type === "course" ? (
              <>
                <p className="text-[13px] text-ink-muted">Ajoutées ou retirées tout de suite, sans bouton Enregistrer.</p>
                <LessonManager productId={product.id} initial={product.lessons} onCount={onLessonCount} />
              </>
            ) : (
              <ServiceFields
                externalUrl={externalUrl}
                onExternalUrl={setExternalUrl}
                instructions={instructions}
                onInstructions={setInstructions}
                errors={{ externalUrl: fieldError("externalUrl"), instructions: fieldError("instructions") }}
              />
            )
          ) : null}

          {section === "page" ? (
            <>
              <RichEditor
                label="Description"
                value={description}
                onChange={setDescription}
                storeId={store.id}
                placeholder="Présentez votre produit : ce qu'il contient, à qui il s'adresse, ce que l'acheteur va obtenir…"
                stickyTopClass="top-[60px] lg:top-0"
              />
              {fieldError("description") ? <p className="text-[13px] text-danger">{fieldError("description")}</p> : null}
            </>
          ) : null}

          {section === "liens" ? <ProductLinks storeSlug={store.slug} productSlug={slug} name={name} /> : null}

          {error && !error.field ? (
            <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger motion-safe:animate-fade-in">
              {error.message}
            </p>
          ) : null}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:sticky lg:bottom-0 lg:border-0 lg:bg-white/95 lg:backdrop-blur">
          <div className="mx-auto flex w-full max-w-[880px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-0 lg:py-4">
            {immediate ? (
              <Button size="lg" variant="secondary" className="flex-1" onClick={close} disabled={fileStatus.busy}>
                Terminé
              </Button>
            ) : (
              <Button size="lg" className="flex-1" state={saveState} onClick={() => void saveSection()}>
                Enregistrer
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ─── Vue d'ensemble en cartes ────────────────────────────────────────── */
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-[60px] items-center gap-2 border-b border-line bg-white/95 px-2 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:px-0">
        <Link
          href="/dashboard/produits"
          aria-label="Retour aux produits"
          className="pressable flex size-11 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-[15px] font-bold">{name || "Produit"}</span>
          <span className="text-xs text-ink-muted">{PRODUCT_TYPES[product.type].label}</span>
        </div>
        {published ? <ShareLinksButton storeSlug={store.slug} productSlug={slug} name={name} /> : null}
      </header>

      <div className="grid grid-cols-2 gap-3 px-4 pt-4 pb-8 motion-safe:animate-fade-in lg:grid-cols-4 lg:gap-4 lg:px-0">
        {/* Visibilité : modifiée tout de suite */}
        <section className="col-span-2 flex flex-col justify-between gap-3 rounded-panel border border-line-strong p-4">
          <span className="text-[15px] font-bold">Visibilité</span>
          <div role="radiogroup" aria-label="Visibilité" className="grid grid-cols-2 gap-1 rounded-field bg-subtle p-1">
            {(
              [
                ["published", "En ligne"],
                ["draft", "Brouillon"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={status === value}
                disabled={statusBusy}
                onClick={() => void toggleStatus(value)}
                className={cn(
                  "pressable flex h-10 items-center justify-center gap-2 rounded-[8px] text-sm",
                  status === value ? "bg-white font-semibold text-ink" : "font-medium text-ink-muted hover:text-ink",
                )}
              >
                <span aria-hidden className={cn("size-2 rounded-full", value === "published" ? "bg-accent" : "bg-warning")} />
                {label}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-ink-muted">
            {published ? "Visible dans votre boutique : les liens fonctionnent." : "Caché : personne ne peut l'acheter."}
          </p>
        </section>

        {/* Infos et prix */}
        <Tile onClick={() => open("infos")} title="Infos et prix" icon={<ImageIcon />} className="col-span-2">
          <span className="flex items-center gap-3">
            <span className="size-14 shrink-0 overflow-hidden rounded-[12px] bg-tint">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="size-full object-cover" />
              ) : null}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">{name}</span>
              <PriceLine base={base} promo={promo} currency={currency} />
            </span>
          </span>
        </Tile>

        {/* Contenu */}
        <Tile onClick={() => open("contenu")} title="Contenu" icon={<ContentIcon />}>
          <span className="text-[22px] leading-none font-bold tabular-nums">{contentSummary.split(" ")[0]}</span>
          <span className="text-[13px] text-ink-muted">{contentSummary.split(" ").slice(1).join(" ")}</span>
        </Tile>

        {/* Page produit */}
        <Tile onClick={() => open("page")} title="Page produit" icon={<PenLine />}>
          <span className={cn("line-clamp-3 text-[13px] leading-snug", isEmptyRichText(description) ? "text-ink-muted" : "text-ink-soft")}>
            {isEmptyRichText(description) ? "Ajoutez une description pour donner envie d'acheter." : descriptionText}
          </span>
        </Tile>

        {/* Liens */}
        {published ? (
          <Tile onClick={() => open("liens")} title="Liens" icon={<Link2 />}>
            <span className="truncate text-[13px] font-medium text-brand-2">{displayUrl(productUrl(store.slug, slug))}</span>
          </Tile>
        ) : null}

        {/* Voir la page */}
        {published ? (
          <a
            href={productUrl(store.slug, slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable flex min-h-[112px] flex-col justify-between gap-2 rounded-panel border border-line-strong bg-white p-4 hover:border-[#c9c9cd]"
          >
            <span className="flex items-center justify-between">
              <span className="text-[15px] font-bold">Voir la page</span>
              <ExternalLink aria-hidden className="size-4 text-ink-muted" />
            </span>
            <span className="text-[13px] text-ink-muted">Comme vos clients la voient</span>
          </a>
        ) : null}

        {/* Supprimer */}
        <button
          type="button"
          onClick={() => confirmDialog.current?.showModal()}
          className={cn(
            "pressable flex min-h-[112px] flex-col justify-between gap-2 rounded-panel border border-danger/25 bg-white p-4 text-left hover:border-danger hover:bg-danger-bg",
            !published && "col-span-2 lg:col-span-1",
          )}
        >
          <span className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-danger">Supprimer</span>
            <Trash2 aria-hidden className="size-4 text-danger" />
          </span>
          <span className="text-[13px] text-ink-muted">Les acheteurs gardent leur accès</span>
        </button>

        {error ? (
          <p role="alert" className="col-span-2 rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger lg:col-span-4">
            {error.message}
          </p>
        ) : null}
      </div>

      {/* Confirmation de suppression */}
      <dialog
        ref={confirmDialog}
        aria-label="Confirmer la suppression"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-[20px] bg-white p-0 text-ink backdrop:bg-ink/40 open:motion-safe:animate-sheet-up sm:m-auto sm:max-w-[420px] sm:rounded-panel"
      >
        <div className="flex flex-col gap-4 px-4 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-5">
          <span className="flex size-12 items-center justify-center rounded-full bg-danger-bg text-danger">
            <Trash2 aria-hidden className="size-5" strokeWidth={2} />
          </span>
          <div className="flex flex-col gap-1.5">
            <strong className="text-[17px] font-bold">Supprimer « {name} » ?</strong>
            <p className="text-sm leading-relaxed text-ink-muted">Il ne sera plus visible ni achetable. Les clients qui l&apos;ont déjà acheté gardent leur accès.</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="lg" onClick={() => confirmDialog.current?.close()} disabled={deleteState !== "idle"}>
              Annuler
            </Button>
            <Button variant="danger" size="lg" state={deleteState} onClick={() => void onDelete()}>
              Supprimer
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function Tile({ onClick, title, icon, children, className }: { onClick: () => void; title: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "pressable group flex min-h-[112px] flex-col justify-between gap-2.5 rounded-panel border border-line-strong bg-white p-4 text-left transition-colors hover:border-[#c9c9cd]",
        className,
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-tint text-brand [&_svg]:size-4">
            {icon}
          </span>
          <span className="text-[15px] font-bold">{title}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">{children}</span>
    </button>
  );
}
