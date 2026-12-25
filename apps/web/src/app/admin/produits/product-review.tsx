"use client";

import { useRef, useState, type ReactNode } from "react";
import { ExternalLink, FileText, Globe, PenLine, PlayCircle, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses, LoadingDots } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet } from "@/components/ui/sheet";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { checkoutUrl, displayUrl, productUrl } from "@/lib/links";
import { formatBytes, fromStoredPricing, PRODUCT_TYPES, type ProductStatus } from "@/lib/products";
import { PriceLine, ProductThumb } from "@/app/dashboard/produits/_components/product-bits";
import { getProductContent, setProductStatus, type ProductContent } from "../actions";
import { Confirm } from "../confirm";
import type { ReviewItem } from "./review-item";

const STATUS = {
  published: { label: "En ligne", tone: "success", icon: Globe },
  draft: { label: "Brouillon", tone: "warning", icon: PenLine },
  archived: { label: "Supprimé", tone: "neutral", icon: Trash2 },
} as const satisfies Record<ProductStatus, unknown>;

function Badges({ product: p, status }: { product: ReviewItem; /** Inutile quand la liste ne montre qu'un seul état. */ status: boolean }) {
  const { label, tone, icon } = STATUS[p.status];
  const blocked = p.storeStatus !== "active";
  if (!status && !blocked) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {status ? (
        <Badge tone={tone} icon={icon}>
          {label}
        </Badge>
      ) : null}
      {blocked ? <Badge tone="danger">Boutique suspendue</Badge> : null}
    </span>
  );
}

const pricingOf = (p: ReviewItem) => fromStoredPricing(p.price, p.compareAt);

/** Produits de toutes les boutiques. En toucher un montre son contenu, et permet de le retirer de la vente. */
export function ProductGrid({ products, showStatus }: { products: ReviewItem[]; showStatus: boolean }) {
  const { open, sheet } = useReview();
  return (
    <>
      <ul className="grid grid-cols-1 gap-3 lg:gap-4 xl:grid-cols-2">
        {products.map((p) => (
          <li key={p.id} className="relative flex items-center gap-3.5 rounded-card border border-line-strong bg-white p-3.5 lg:gap-5 lg:rounded-[26px] lg:p-5">
            <ProductThumb coverUrl={p.coverUrl} type={p.type} className="size-[92px] rounded-[20px] lg:size-[116px] lg:rounded-[24px]" />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <Badges product={p} status={showStatus} />
              <button
                type="button"
                onClick={() => open(p)}
                className="line-clamp-2 text-left text-base leading-snug font-semibold tracking-[-0.02em] text-pretty after:absolute after:inset-0 after:rounded-card hover:after:bg-brand/4 lg:text-[17px] lg:after:rounded-[26px]"
              >
                {p.name}
              </button>
              <PriceLine {...pricingOf(p)} currency={p.currency} />
              <span className="w-full truncate text-sm font-medium text-ink-soft">{p.storeName}</span>
              <span className="text-sm text-ink-muted">
                {plural(p.sales, "vente")}, {p.when}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {sheet}
    </>
  );
}

/** Quelques produits en lignes serrées (vue d'ensemble). */
export function ProductLines({ products }: { products: ReviewItem[] }) {
  const { open, sheet } = useReview();
  return (
    <>
      <ul>
        {products.map((p) => (
          <li key={p.id} className="relative flex min-h-[68px] items-center gap-3 border-t border-line py-2.5 first:border-0">
            <ProductThumb coverUrl={p.coverUrl} type={p.type} className="size-12 rounded-[16px]" />
            <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
              <button type="button" onClick={() => open(p)} className="truncate text-left text-[14.5px] font-semibold after:absolute after:-inset-x-2 after:inset-y-0 after:rounded-[14px] hover:after:bg-brand/4">
                {p.name}
              </button>
              <span className="truncate text-[13px] text-ink-muted">{p.storeName}</span>
            </span>
            <span className="shrink-0 text-[13px] text-ink-muted">{p.day}</span>
          </li>
        ))}
      </ul>
      {sheet}
    </>
  );
}

type Answer = Awaited<ReturnType<typeof getProductContent>>;

/** Une seule fenêtre pour toute la liste. Le contenu du produit se charge à l'ouverture. */
function useReview() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [product, setProduct] = useState<ReviewItem>();
  const [loaded, setLoaded] = useState<{ id: string; answer: Answer }>();

  async function load(id: string) {
    const answer = await callAction(getProductContent(id));
    setLoaded({ id, answer });
  }

  function open(p: ReviewItem) {
    setProduct(p);
    setLoaded(undefined);
    dialog.current?.showModal();
    void load(p.id);
  }

  // Un autre produit a pu être ouvert pendant le chargement.
  const answer = product && loaded?.id === product.id ? loaded.answer : undefined;
  const sheet = (
    <Sheet
      ref={dialog}
      title={product?.name ?? "Produit"}
      description={product ? `${product.storeName}, ${PRODUCT_TYPES[product.type].label.toLowerCase()}` : undefined}
      // Vidée en se fermant : rouverte, elle ne doit pas reprendre à la question d'avant.
      onClose={() => setProduct(undefined)}
      className="sm:max-w-[640px]"
    >
      {product ? (
        <>
          <div className="flex items-center gap-4">
            <ProductThumb coverUrl={product.coverUrl} type={product.type} className="size-[104px] rounded-[22px]" />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <Badges product={product} status />
              <PriceLine {...pricingOf(product)} currency={product.currency} className="text-lg" />
              <span className="text-sm text-ink-muted">
                {plural(product.sales, "vente")}, {product.when}
              </span>
            </div>
          </div>
          <Decision product={product} onDone={() => dialog.current?.close()} />
          {!answer ? (
            <div role="status" aria-label="Chargement du contenu" className="flex h-40 items-center justify-center text-brand">
              <LoadingDots />
            </div>
          ) : answer.ok ? (
            <Content product={product} content={answer.data} />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <FormAlert className="w-full">{answer.error}</FormAlert>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setLoaded(undefined);
                  void load(product.id);
                }}
              >
                Réessayer
              </Button>
            </div>
          )}
        </>
      ) : null}
    </Sheet>
  );
  return { open, sheet };
}

/** Voir les pages publiques, retirer de la vente ou remettre en vente (après confirmation). */
function Decision({ product: p, onDone }: { product: ReviewItem; onDone: () => void }) {
  const [asking, setAsking] = useState(false);
  const online = p.status === "published";
  // Un brouillon jamais publié n'est pas fini : seul le vendeur peut le mettre en vente.
  const canRestore = p.status === "draft" && p.publishedAt !== null;
  if (!online && !canRestore) return null;

  if (asking)
    return (
      <Confirm
        danger={online}
        yes={online ? "Retirer de la vente" : "Remettre en vente"}
        no={online ? "Laisser en vente" : "Annuler"}
        action={() => setProductStatus(p.id, p.storeSlug, online ? "draft" : "published")}
        onDone={onDone}
        onCancel={() => setAsking(false)}
      >
        {online ? (
          <>
            Plus personne ne pourra l&apos;acheter&nbsp;; les anciens acheteurs gardent leur accès. Le vendeur peut le remettre en ligne&nbsp;: pour l&apos;en empêcher, suspendez{" "}
            <Link href={`/admin/boutiques?q=${p.storeSlug}`} className="font-semibold text-brand underline underline-offset-4">
              sa boutique
            </Link>
            .
          </>
        ) : (
          <>Il pourra de nouveau être acheté dans la boutique {p.storeName}.</>
        )}
      </Confirm>
    );

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {online && p.storeStatus === "active" ? (
        <>
          <PublicPage href={productUrl(p.storeSlug, p.slug)}>Page produit</PublicPage>
          <PublicPage href={checkoutUrl(p.storeSlug, p.slug)}>Paiement</PublicPage>
        </>
      ) : null}
      <Button variant={online ? "ghost" : "soft"} onClick={() => setAsking(true)} className={cn("col-span-2", online && "bg-danger-bg text-danger hover:bg-danger-bg hover:text-danger-hover")}>
        {online ? "Retirer de la vente" : "Remettre en vente"}
      </Button>
    </div>
  );
}

function PublicPage({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", className: "px-4" })}>
      {children}
      <ExternalLink aria-hidden strokeWidth={2} />
    </a>
  );
}

/** Adresse donnée par un vendeur : seulement un vrai lien web. */
const webUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

function Content({ product, content: c }: { product: ReviewItem; content: ProductContent }) {
  const contact = webUrl(c.externalUrl);
  const empty = c.files.length === 0 && c.lessons.length === 0 && !c.instructionsHtml && !contact;
  return (
    <>
      <Block title="Ce que l'acheteur reçoit">
        {c.files.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {c.files.map((f, i) => (
              <li key={i} className="flex items-center gap-2.5 text-[15px]">
                <FileText aria-hidden className="size-[18px] shrink-0 text-brand" strokeWidth={1.9} />
                <span className="min-w-0 flex-1 wrap-anywhere">{f.name}</span>
                <span className="shrink-0 text-sm text-ink-muted">{formatBytes(f.size)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {c.lessons.length > 0 ? (
          <ol className="flex flex-col gap-2">
            {c.lessons.map((l, i) => {
              const video = webUrl(l.videoUrl);
              return (
                <li key={i} className="flex items-center gap-2.5 text-[15px]">
                  <PlayCircle aria-hidden className="size-[18px] shrink-0 text-brand" strokeWidth={1.9} />
                  <span className="min-w-0 flex-1">{l.title}</span>
                  {video ? <Outside href={video}>Vidéo</Outside> : null}
                </li>
              );
            })}
          </ol>
        ) : null}
        {/* Message affiché après le paiement. */}
        {c.instructionsHtml ? <div className="rich-content text-[15px]" dangerouslySetInnerHTML={{ __html: c.instructionsHtml }} /> : null}
        {contact ? <Outside href={contact}>{displayUrl(contact)}</Outside> : null}
        {empty ? <p className="text-[15px] text-ink-muted">Rien n&apos;a encore été ajouté.</p> : null}
      </Block>

      <Block title="Présentation">
        {c.summary ? <p className="text-[15px] font-medium text-pretty">{c.summary}</p> : null}
        {c.descriptionHtml ? <div className="rich-content text-[15px]" dangerouslySetInnerHTML={{ __html: c.descriptionHtml }} /> : null}
        {c.summary || c.descriptionHtml ? null : <p className="text-[15px] text-ink-muted">Aucun texte.</p>}
      </Block>

      <Link href={`/admin/boutiques?q=${product.storeSlug}`} className="pressable flex items-center gap-3 rounded-[20px] border border-line-strong px-4 py-3 hover:bg-line">
        <Store aria-hidden className="size-5 shrink-0 text-brand" strokeWidth={1.9} />
        <span className="flex min-w-0 flex-col leading-[1.4]">
          <span className="truncate text-[15px] font-semibold">{product.storeName}</span>
          <span className="truncate text-sm text-ink-muted">{c.ownerEmail}</span>
        </span>
      </Link>
    </>
  );
}

function Outside({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="-my-2 inline-flex min-h-9 max-w-full min-w-0 items-center gap-1.5 self-start text-sm font-semibold text-brand hover:underline">
      <span className="truncate">{children}</span>
      <ExternalLink aria-hidden className="size-[15px] shrink-0" strokeWidth={2} />
    </a>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-strong px-4 py-3.5">
      <h3 className="text-[13.5px] font-semibold text-ink-muted">{title}</h3>
      {children}
    </section>
  );
}
