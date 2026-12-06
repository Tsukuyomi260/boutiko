"use client";

import { useCallback, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { parsePrice, priceToInput, PRODUCT_SUMMARY_MAX, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { CoverPicker } from "../_components/cover-picker";
import { FileManager, type ExistingFile } from "../_components/file-manager";
import { LessonManager } from "../_components/lesson-manager";
import { PriceFields } from "../_components/price-fields";
import { ServiceFields } from "../_components/product-bits";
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

export function ProductEditor({
  product,
  store,
}: {
  product: EditableProduct;
  store: { id: string; slug: string; currency: string };
}) {
  const router = useRouter();
  const currency = store.currency;

  const [status, setStatus] = useState(product.status);
  const [savedStatus, setSavedStatus] = useState(product.status);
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

  const [error, setError] = useState<FormError>();
  const [saveState, setSaveState] = useState<ButtonState>("idle");
  const [deleteState, setDeleteState] = useState<ButtonState>("idle");
  const confirmDialog = useRef<HTMLDialogElement>(null);

  const base = parsePrice(baseInput, currency);
  const promo = showPromo ? parsePrice(promoInput, currency) : null;
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  const onFileStatus = useCallback((s: { done: number; busy: boolean }) => setFileStatus(s), []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saveState !== "idle") return;
    setError(undefined);
    if (fileStatus.busy) return setError({ message: "Patientez : l'envoi des fichiers n'est pas terminé." });
    if (showPromo && promoInput && (promo == null || base == null || promo >= base)) {
      return setError({ message: "Le prix promotionnel doit être plus bas que le prix de base.", field: "promo" });
    }

    setSaveState("loading");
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
      status,
    });
    if (!res.ok) {
      setSaveState("idle");
      setError({ message: res.error, field: res.field });
      if (res.field) document.querySelector("[aria-invalid=true]")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setSlug(res.data.slug);
    setSavedStatus(res.data.status);
    setSaveState("success");
    router.refresh();
    setTimeout(() => setSaveState("idle"), 1600);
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

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      {/* En-tête */}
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
        {savedStatus === "published" ? <ShareLinksButton storeSlug={store.slug} productSlug={slug} name={name} /> : null}
      </header>

      <div className="flex flex-col gap-4 px-4 pt-4 pb-32 lg:px-0 lg:pb-8">
        {/* Statut */}
        <Section title="Visibilité">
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
                onClick={() => setStatus(value)}
                className={cn(
                  "pressable flex h-10 items-center justify-center gap-2 rounded-[8px] text-sm",
                  status === value ? "bg-white font-semibold text-ink" : "font-medium text-ink-muted hover:text-ink",
                )}
              >
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", value === "published" ? "bg-accent" : "bg-warning")}
                />
                {label}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-ink-muted">
            {status === "published"
              ? "Visible dans votre boutique : les liens de paiement fonctionnent."
              : "Caché : personne ne peut l'acheter tant qu'il est en brouillon."}
          </p>
          {savedStatus === "published" ? (
            <details className="group">
              <summary className="pressable flex h-10 w-fit cursor-pointer list-none items-center rounded-[8px] px-1 text-[13px] font-semibold text-brand-2 hover:bg-subtle [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Afficher les liens de partage</span>
                <span className="hidden group-open:inline">Masquer les liens</span>
              </summary>
              <div className="pt-2">
                <ProductLinks storeSlug={store.slug} productSlug={slug} name={name} />
              </div>
            </details>
          ) : null}
        </Section>

        {/* Infos */}
        <Section title="Infos">
          <CoverPicker storeId={store.id} value={coverUrl} onChange={setCoverUrl} />
          <Field
            label="Nom du produit"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldError("name")}
            maxLength={140}
            className="[&_input]:h-12"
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
            label="Résumé en une phrase"
            value={summary}
            onChange={setSummary}
            max={PRODUCT_SUMMARY_MAX}
            rows={3}
            error={fieldError("summary")}
          />
        </Section>

        {/* Contenu */}
        <Section
          title={product.type === "file" ? "Fichiers livrés" : product.type === "course" ? "Leçons" : "Après le paiement"}
          description={
            product.type === "file"
              ? "Ajoutés ou retirés tout de suite, sans bouton Enregistrer."
              : product.type === "course"
                ? "Ajoutées ou retirées tout de suite, sans bouton Enregistrer."
                : undefined
          }
        >
          {product.type === "file" ? (
            <FileManager storeId={store.id} productId={product.id} initial={product.files} onStatus={onFileStatus} />
          ) : product.type === "course" ? (
            <LessonManager productId={product.id} initial={product.lessons} />
          ) : (
            <ServiceFields
              externalUrl={externalUrl}
              onExternalUrl={setExternalUrl}
              instructions={instructions}
              onInstructions={setInstructions}
              errors={{ externalUrl: fieldError("externalUrl"), instructions: fieldError("instructions") }}
            />
          )}
        </Section>

        {/* Page produit */}
        <Section title="Page produit">
          <RichEditor
            label="Description"
            value={description}
            onChange={setDescription}
            storeId={store.id}
            placeholder="Présentez votre produit : ce qu'il contient, à qui il s'adresse, ce que l'acheteur va obtenir…"
            stickyTopClass="top-[60px] lg:top-0"
          />
          {fieldError("description") ? <p className="text-[13px] text-danger">{fieldError("description")}</p> : null}
        </Section>

        {/* Suppression */}
        <Section title="Supprimer">
          <p className="text-[13px] leading-relaxed text-ink-muted">
            Le produit disparaît de votre boutique et ses liens ne marchent plus. Les clients qui l&apos;ont déjà acheté
            gardent leur accès.
          </p>
          <Button
            variant="secondary"
            className="w-fit border-danger/30 text-danger hover:border-danger hover:bg-danger-bg"
            onClick={() => confirmDialog.current?.showModal()}
          >
            <Trash2 aria-hidden strokeWidth={1.9} />
            Supprimer le produit
          </Button>
        </Section>

        {error && !error.field ? (
          <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger motion-safe:animate-fade-in">
            {error.message}
          </p>
        ) : null}
      </div>

      {/* Enregistrer : toujours à portée de pouce */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:sticky lg:bottom-0 lg:border-0 lg:bg-white/95 lg:backdrop-blur">
        <div className="mx-auto flex w-full max-w-[640px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-0 lg:py-4">
          <Button type="submit" size="lg" className="flex-1" state={saveState}>
            Enregistrer les modifications
          </Button>
        </div>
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
            <p className="text-sm leading-relaxed text-ink-muted">
              Il ne sera plus visible ni achetable. Les clients qui l&apos;ont déjà acheté gardent leur accès.
            </p>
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
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-panel border border-line-strong p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-bold tracking-[-0.01em]">{title}</h2>
        {description ? <p className="text-[13px] text-ink-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
