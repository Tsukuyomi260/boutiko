"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CalendarCheck,
  ChevronRight,
  ExternalLink,
  FileText,
  Info,
  Link2,
  ListChecks,
  PenLine,
  PlayCircle,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { backgroundOk, BG_PRESETS } from "@/lib/theme";
import { displayUrl, productUrl } from "@/lib/links";
import { isEmptyRichText, parsePrice, priceToInput, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager, type ExistingFile } from "../_components/file-manager";
import { LessonManager } from "../_components/lesson-manager";
import { PriceFields } from "../_components/price-fields";
import { PriceLine } from "../_components/product-bits";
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
  pageBg: string | null;
  files: ExistingFile[];
  lessons: LessonRow[];
};

type FormError = { message: string; field?: string };
type SectionKey = "infos" | "prix" | "contenu" | "page" | "instructions" | "liens";

const SECTIONS: Record<SectionKey, { title: string; icon: LucideIcon; hint?: string }> = {
  infos: { title: "Informations", icon: Info },
  prix: { title: "Prix", icon: Banknote },
  contenu: { title: "Contenu livré", icon: FileText },
  page: { title: "Description", icon: PenLine },
  instructions: { title: "Après l'achat", icon: ListChecks, hint: "Ce que l'acheteur lit juste après avoir payé" },
  liens: { title: "Liens de partage", icon: Link2 },
};

/** Texte brut d'un HTML, pour les aperçus des cartes. */
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Ordinateur (≥ 1024 px) : menu latéral. Téléphone : cartes. */
function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

/**
 * Modification d'un produit.
 * Téléphone : vue d'ensemble en cartes, chaque carte ouvre sa partie en plein écran.
 * Ordinateur : menu des parties à gauche, la partie choisie à droite.
 */
export function ProductEditor({ product, store }: { product: EditableProduct; store: { id: string; slug: string; currency: string } }) {
  const router = useRouter();
  const desktop = useIsDesktop();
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
  // Ancien format (texte simple) : converti en paragraphes pour l'éditeur riche.
  const [instructions, setInstructions] = useState(() =>
    product.instructions && !/<[a-z][\s\S]*>/i.test(product.instructions)
      ? product.instructions
          .split(/\n{2,}/)
          .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
          .join("")
      : product.instructions,
  );
  const [pageBg, setPageBg] = useState<string | null>(product.pageBg);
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
  const published = status === "published";
  const isService = product.type === "service";

  // Parties proposées selon le type de produit (un service n'a pas de fichiers ni de leçons).
  const keys: SectionKey[] = ["infos", "prix", ...(isService ? [] : (["contenu"] as const)), "page", "instructions", ...(published ? (["liens"] as const) : [])];
  const current: SectionKey = section && keys.includes(section) ? section : "infos";

  // Partie dans l'adresse (?partie=…) : le retour du téléphone ramène aux cartes.
  useEffect(() => {
    const read = () => {
      const p = new URLSearchParams(window.location.search).get("partie");
      setSection(p && p in SECTIONS ? (p as SectionKey) : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  function open(next: SectionKey) {
    setError(undefined);
    if (desktop) {
      window.history.replaceState(null, "", `?partie=${next}`);
      setSection(next);
      return;
    }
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
      pageBgColor: pageBg,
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
      if (!desktop) close();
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

  /* ─── Contenu d'une partie (partagé téléphone / ordinateur) ───────────── */
  function renderSection(k: SectionKey) {
    if (k === "infos")
      return (
        <>
          <CoverPicker storeId={store.id} value={coverUrl} onChange={setCoverUrl} />
          <Field label="Nom du produit" value={name} onChange={(e) => setName(e.target.value)} error={fieldError("name")} maxLength={140} className="[&_input]:h-12" />
          <TextArea label="Résumé en une phrase" value={summary} onChange={setSummary} max={PRODUCT_SUMMARY_MAX} rows={3} error={fieldError("summary")} />
        </>
      );
    if (k === "prix")
      return (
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
      );
    if (k === "contenu")
      return product.type === "file" ? (
        <>
          <p className="text-[13px] text-ink-muted">Ajoutés ou retirés tout de suite, sans bouton Enregistrer.</p>
          <FileManager storeId={store.id} productId={product.id} initial={product.files} onStatus={onFileStatus} />
        </>
      ) : (
        <>
          <p className="text-[13px] text-ink-muted">Ajoutées ou retirées tout de suite, sans bouton Enregistrer.</p>
          <LessonManager productId={product.id} initial={product.lessons} onCount={onLessonCount} />
        </>
      );
    if (k === "page")
      return (
        <>
          <PageBgPicker value={pageBg} onChange={setPageBg} />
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
      );
    if (k === "instructions")
      return (
        <>
          <p className="text-[13px] leading-relaxed text-ink-muted">
            Affichées à l&apos;acheteur juste après le paiement, sur sa page d&apos;accès : comment utiliser le produit, rejoindre un groupe, vous
            contacter…{isService ? " Obligatoire pour un service." : ""}
          </p>
          <RichEditor
            label="Instructions après achat"
            value={instructions}
            onChange={setInstructions}
            storeId={store.id}
            placeholder={"🎉 Merci pour votre achat !\nVoici comment accéder à votre formation…"}
            stickyTopClass="top-[60px] lg:top-0"
          />
          {fieldError("instructions") ? <p className="text-[13px] text-danger">{fieldError("instructions")}</p> : null}
          <Field
            label="Lien de contact (facultatif)"
            type="url"
            inputMode="url"
            placeholder="https://wa.me/22990000000"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            error={fieldError("externalUrl")}
            hint="WhatsApp, Telegram, Calendly… Un bouton « Contacter le vendeur » s'affiche sous les instructions."
            autoCapitalize="none"
            spellCheck={false}
          />
        </>
      );
    return <ProductLinks storeSlug={store.slug} productSlug={slug} name={name} />;
  }

  const immediate = (k: SectionKey) => k === "liens" || k === "contenu";
  const errorBox =
    error && !error.field ? (
      <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger motion-safe:animate-fade-in">
        {error.message}
      </p>
    ) : null;

  const statusToggle = (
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
            "pressable flex h-9 items-center justify-center gap-2 rounded-[8px] px-3 text-sm",
            status === value ? "bg-white font-semibold text-ink" : "font-medium text-ink-muted hover:text-ink",
          )}
        >
          <span aria-hidden className={cn("size-2 rounded-full", value === "published" ? "bg-accent" : "bg-warning")} />
          {label}
        </button>
      ))}
    </div>
  );

  const deleteDialog = (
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
  );

  /* ─── Ordinateur : menu latéral + partie choisie ──────────────────────── */
  if (desktop) {
    const meta = SECTIONS[current];
    return (
      <div className="flex flex-col gap-5 py-6">
        <header className="flex items-center gap-3">
          <Link
            href="/dashboard/produits"
            aria-label="Retour aux produits"
            className="pressable flex size-11 shrink-0 items-center justify-center rounded-field border border-line-strong text-ink-soft hover:bg-subtle hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-[22px] font-bold tracking-[-0.02em] uppercase">{name || "Produit"}</span>
            <span className="text-xs text-ink-muted">{PRODUCT_TYPES[product.type].label}</span>
          </div>
          {published ? (
            <a
              href={productUrl(store.slug, slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable flex h-11 items-center gap-2 rounded-field border border-line-strong px-4 text-sm font-semibold hover:bg-sidebar"
            >
              <ExternalLink aria-hidden className="size-4" /> Voir
            </a>
          ) : null}
          {statusToggle}
          {published ? <ShareLinksButton storeSlug={store.slug} productSlug={slug} name={name} /> : null}
        </header>

        <div className="grid grid-cols-[230px_minmax(0,1fr)] gap-6">
          <nav aria-label="Parties du produit" className="flex h-fit flex-col gap-1 rounded-panel bg-subtle p-2 lg:sticky lg:top-6">
            {keys.map((k) => {
              const S = SECTIONS[k];
              const active = k === current;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => open(k)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "pressable flex h-11 items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium",
                    active ? "bg-ink text-white" : "text-ink-soft hover:bg-white hover:text-ink",
                  )}
                >
                  <S.icon aria-hidden className="size-[18px] shrink-0" strokeWidth={1.9} />
                  {k === "contenu" && product.type === "course" ? "Leçons" : k === "contenu" ? "Fichiers" : S.title}
                </button>
              );
            })}
            <span className="my-1 h-px bg-line-strong" />
            <button
              type="button"
              onClick={() => confirmDialog.current?.showModal()}
              className="pressable flex h-11 items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-danger hover:bg-danger-bg"
            >
              <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.9} />
              Supprimer
            </button>
          </nav>

          <section aria-label={meta.title} className="flex min-w-0 flex-col rounded-panel border border-line-strong">
            <div className="flex flex-col gap-0.5 border-b border-line px-5 py-4">
              <h2 className="text-[17px] font-bold">{meta.title}</h2>
              {meta.hint ? <p className="text-[13px] text-ink-muted">{meta.hint}</p> : null}
            </div>
            <div key={current} className="flex flex-col gap-4 p-5 motion-safe:animate-fade-in">
              {renderSection(current)}
              {errorBox}
            </div>
            {immediate(current) ? null : (
              <div className="sticky bottom-0 flex justify-end rounded-b-panel border-t border-line bg-white/95 px-5 py-3 backdrop-blur">
                <Button state={saveState} onClick={() => void saveSection()}>
                  Enregistrer
                </Button>
              </div>
            )}
          </section>
        </div>
        {deleteDialog}
      </div>
    );
  }

  /* ─── Téléphone : partie ouverte en plein écran ───────────────────────── */
  if (section) {
    const k = current;
    return (
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-2 border-b border-line bg-white/95 px-2 backdrop-blur">
          <button
            type="button"
            onClick={close}
            aria-label="Retour aux cartes du produit"
            className="pressable flex size-11 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-[15px] font-bold">{SECTIONS[k].title}</span>
            <span className="truncate text-xs text-ink-muted">{name || "Produit"}</span>
          </div>
        </header>
        <div className="flex flex-col gap-4 px-4 pt-4 pb-32 motion-safe:animate-slide-in">
          {renderSection(k)}
          {errorBox}
        </div>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
          <div className="mx-auto flex w-full max-w-[880px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
            {immediate(k) ? (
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

  /* ─── Téléphone : vue d'ensemble en cartes ────────────────────────────── */
  const ContentIcon = product.type === "course" ? PlayCircle : product.type === "file" ? FileText : CalendarCheck;
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-[60px] items-center gap-2 border-b border-line bg-white/95 px-2 backdrop-blur">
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

      <div className="grid grid-cols-2 gap-3 px-4 pt-4 pb-8 motion-safe:animate-fade-in">
        <section className="col-span-2 flex flex-col gap-3 rounded-panel border border-line-strong p-4">
          <span className="text-[15px] font-bold">Visibilité</span>
          {statusToggle}
          <p className="text-[13px] text-ink-muted">{published ? "Visible dans votre boutique : les liens fonctionnent." : "Caché : personne ne peut l'acheter."}</p>
        </section>

        <Tile onClick={() => open("infos")} title="Informations" icon={<Info />} className="col-span-2">
          <span className="flex items-center gap-3">
            <span className="size-14 shrink-0 overflow-hidden rounded-[12px] bg-tint">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="size-full object-cover" />
              ) : null}
            </span>
            <span className="truncate text-sm font-semibold">{name}</span>
          </span>
        </Tile>

        <Tile onClick={() => open("prix")} title="Prix" icon={<Banknote />}>
          <PriceLine base={base} promo={promo} currency={currency} />
        </Tile>

        {isService ? null : (
          <Tile onClick={() => open("contenu")} title={product.type === "course" ? "Leçons" : "Fichiers"} icon={<ContentIcon />}>
            <span className="text-[22px] leading-none font-bold tabular-nums">{product.type === "course" ? lessonCount : fileStatus.done}</span>
            <span className="text-[13px] text-ink-muted">{product.type === "course" ? "leçon(s)" : "fichier(s)"}</span>
          </Tile>
        )}

        <Tile onClick={() => open("page")} title="Description" icon={<PenLine />}>
          <span className={cn("line-clamp-3 text-[13px] leading-snug", isEmptyRichText(description) ? "text-ink-muted" : "text-ink-soft")}>
            {isEmptyRichText(description) ? "Donnez envie d'acheter." : plain(description)}
          </span>
        </Tile>

        <Tile onClick={() => open("instructions")} title="Après l'achat" icon={<ListChecks />} className={isService ? "" : "col-span-2"}>
          <span className={cn("line-clamp-2 text-[13px] leading-snug", isEmptyRichText(instructions) ? "text-ink-muted" : "text-ink-soft")}>
            {isEmptyRichText(instructions) ? "Instructions, contacts, prochaines étapes…" : plain(instructions)}
          </span>
        </Tile>

        {published ? (
          <Tile onClick={() => open("liens")} title="Liens" icon={<Link2 />}>
            <span className="truncate text-[13px] font-medium text-brand-2">{displayUrl(productUrl(store.slug, slug))}</span>
          </Tile>
        ) : null}

        <button
          type="button"
          onClick={() => confirmDialog.current?.showModal()}
          className={cn(
            "pressable flex min-h-[112px] flex-col justify-between gap-2 rounded-panel border border-danger/25 bg-white p-4 text-left hover:border-danger hover:bg-danger-bg",
            !published && "col-span-2",
          )}
        >
          <span className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-danger">Supprimer</span>
            <Trash2 aria-hidden className="size-4 text-danger" />
          </span>
          <span className="text-[13px] text-ink-muted">Les acheteurs gardent leur accès</span>
        </button>

        {error ? <p role="alert" className="col-span-2 rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger">{error.message}</p> : null}
      </div>
      {deleteDialog}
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

/** Fond de la page du produit (et de son paiement) : couleurs claires proposées ou personnalisée. */
function PageBgPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [custom, setCustom] = useState(value && !BG_PRESETS.some((b) => b.value === value) ? value : "#FFFFFF");
  const ok = backgroundOk(custom);
  return (
    <div className="flex flex-col gap-2.5 rounded-card border border-line-strong p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">Fond de la page</span>
        <span className="text-xs text-ink-muted">Page produit et paiement</span>
      </div>
      <div role="radiogroup" aria-label="Fond de la page" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={value === null}
          onClick={() => onChange(null)}
          className={cn(
            "pressable h-9 rounded-full border px-3 text-[13px] font-semibold",
            value === null ? "border-ink bg-ink text-white" : "border-line-strong text-ink-soft hover:bg-sidebar",
          )}
        >
          Comme la boutique
        </button>
        {BG_PRESETS.map((b) => (
          <button
            key={b.value}
            type="button"
            role="radio"
            aria-checked={value === b.value}
            aria-label={b.name}
            title={b.name}
            onClick={() => onChange(b.value)}
            className={cn("pressable size-9 rounded-full ring-1 ring-black/15", value === b.value && "ring-2 ring-ink ring-offset-2")}
            style={{ background: b.value }}
          />
        ))}
        <label
          className={cn(
            "relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-1 ring-black/15",
            value === custom && value !== null && !BG_PRESETS.some((b) => b.value === value) && "ring-2 ring-ink ring-offset-2",
          )}
          style={{ background: "conic-gradient(from 0deg, #fde2e4, #fff1c1, #d8f3dc, #dbeafe, #ede9fe, #fde2e4)" }}
          title="Couleur personnalisée"
        >
          <span className="sr-only">Couleur personnalisée</span>
          <input
            type="color"
            value={custom}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setCustom(v);
              if (backgroundOk(v)) onChange(v);
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      {!ok ? <span className="text-[13px] text-danger">Trop foncé : choisissez une couleur claire pour garder le texte lisible.</span> : null}
      <span className="flex items-center gap-2 text-xs text-ink-muted">
        <span className="size-4 rounded ring-1 ring-black/15" style={{ background: value ?? "#FFFFFF" }} />
        {value ? `Fond choisi : ${value}` : "Le fond de la boutique est utilisé."} Pensez à enregistrer.
      </span>
    </div>
  );
}
