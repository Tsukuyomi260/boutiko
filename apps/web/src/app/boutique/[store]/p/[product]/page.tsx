import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CalendarCheck,
  Download,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  PlayCircle,
  ShieldCheck,
  Mail,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { BuyButton } from "@/components/storefront/buy-button";
import { PixelEvent } from "@/components/storefront/meta-pixel";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { PageBackground } from "@/components/storefront/page-background";
import { TrackView } from "@/components/storefront/track-view";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { Price } from "@/components/storefront/price";
import { ProductCard } from "@/components/storefront/product-card";
import { StoreAvatar } from "@/components/store/store-avatar";
import { cn } from "@/lib/cn";
import { minorUnit } from "@/lib/format";
import { productUrl } from "@/lib/links";
import { CARD_ENABLED, findNetwork } from "@/lib/payment-networks";
import { formatBytes, isEmptyRichText, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { getStorefront, getStoreProduct, type ProductOutline, type PublicProduct } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

type Params = PageProps<"/boutique/[store]/p/[product]">["params"];

export async function generateMetadata({ params }: PageProps<"/boutique/[store]/p/[product]">): Promise<Metadata> {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) return { title: "Produit introuvable" };
  const description = product.summary || `${product.name}, par ${front.store.name}. Paiement par Mobile Money ou carte.`;
  const url = productUrl(storeSlug, productSlug);
  return {
    title: { absolute: `${product.name} · ${front.store.name}` },
    description,
    alternates: { canonical: url },
    openGraph: {
      title: product.name,
      description,
      url,
      siteName: front.store.name,
      type: "website",
      images: product.coverUrl ? [{ url: product.coverUrl }] : undefined,
    },
    twitter: { card: product.coverUrl ? "summary_large_image" : "summary", title: product.name, description },
  };
}

export default function ProductPage({ params }: PageProps<"/boutique/[store]/p/[product]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductView params={params} />
    </Suspense>
  );
}

const TYPE_ICONS: Record<ProductType, LucideIcon> = { file: FileText, course: PlayCircle, service: CalendarCheck };

async function ProductView({ params }: { params: Params }) {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) notFound();
  const { store } = front;
  const base = await storeBasePath(storeSlug);
  const buyHref = `${base}/payer/${product.slug}`;
  const paid = product.promo ?? product.base;
  // Autres produits : seulement si le vendeur l'a activé (Paramètres → Apparence).
  const others = store.showOtherProducts ? front.products.filter((p) => p.id !== product.id).slice(0, 4) : [];
  const Icon = TYPE_ICONS[product.type];
  const hasDescription = !isEmptyRichText(product.descriptionHtml);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.summary ?? undefined,
    image: product.coverUrl ?? undefined,
    brand: { "@type": "Brand", name: store.name },
    offers: {
      "@type": "Offer",
      price: paid / 10 ** minorUnit(product.currency),
      priceCurrency: product.currency,
      availability: "https://schema.org/InStock",
      url: productUrl(storeSlug, productSlug),
    },
  };

  return (
    <>
      <article
        className={cn(
          "mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-12 lg:gap-y-10 lg:pt-10",
          others.length > 0 ? "pb-10 lg:pb-14" : "pb-32 lg:pb-16",
        )}
      >
        {/* Image */}
        <div className="relative aspect-square overflow-hidden rounded-panel border border-line bg-tint motion-safe:animate-fade-in lg:col-start-1 lg:row-start-1">
          {product.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.coverUrl} alt={product.name} fetchPriority="high" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-brand">
              <Icon aria-hidden className="size-16" strokeWidth={1.2} />
            </span>
          )}
        </div>

        {/* Achat : sous l'image sur téléphone, colonne collante sur ordinateur */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
          <div className="flex flex-col items-center gap-3 text-center motion-safe:animate-rise">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-soft">
              <Icon aria-hidden className="size-3.5" strokeWidth={2} />
              {PRODUCT_TYPES[product.type].label}
            </span>
            <h1 className="w-full text-center text-[26px] leading-[1.15] font-bold tracking-[-0.02em] text-balance break-words lg:text-[30px]">{product.name}</h1>
            {product.summary ? <p className="text-[15px] leading-relaxed text-ink-soft">{product.summary}</p> : null}
            <Price base={product.base} promo={product.promo} currency={product.currency} size="lg" className="mt-1 justify-center" />
          </div>

          <BuyButton href={buyHref} anim={store.buyButtonStyle} className="hidden lg:flex">
            Acheter maintenant
          </BuyButton>

          {/* Confiance : des icônes, peu de mots. */}
          <div className="flex flex-col gap-3 rounded-card border border-line-strong p-3">
            <ul className="grid grid-cols-3 gap-2">
              <Trust icon={ShieldCheck} label="Sécurisé" />
              <Trust icon={Zap} label="Instantané" />
              <Trust icon={Mail} label="Par e-mail" />
            </ul>
            <PaymentLogos />
          </div>

          {/* Vendeur, centré, avec badge de certification */}
          <Link href={base || "/"} className="pressable flex flex-col items-center gap-2 rounded-card border-t border-line pt-4 text-center">
            <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={44} />
            <span className="flex flex-col items-center">
              <span className="text-xs text-ink-muted">Vendu par</span>
              <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                {store.name}
                <VerifiedBadge size={17} />
              </span>
            </span>
          </Link>
        </aside>

        {/* Ce que l'acheteur reçoit */}
        <Included product={product} outline={product.outline} />

        {/* Description */}
        {hasDescription ? (
          <section aria-label="Description" className="border-t border-line pt-6 lg:col-start-1">
            <div className="rich-content" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
          </section>
        ) : null}

        {/* Rappel en fin de page */}
        <div className="flex flex-col items-center gap-3 rounded-panel bg-subtle p-5 text-center lg:col-start-1">
          <span className="text-[15px] font-semibold text-balance">{product.name}</span>
          <Price base={product.base} promo={product.promo} currency={product.currency} className="justify-center" />
          <BuyButton href={buyHref} anim={store.buyButtonStyle}>
            Acheter maintenant
          </BuyButton>
        </div>
      </article>

      {others.length > 0 ? (
        <section aria-labelledby="more-title" className="border-t border-line">
          <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pt-8 pb-32 sm:px-6 lg:pb-16">
            <h2 id="more-title" className="text-[17px] font-bold">
              Autres produits de {store.name}
            </h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:grid-cols-4">
              {others.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} href={`${base}/p/${p.slug}`} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Barre d'achat toujours visible sur téléphone */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[var(--sf-bg)] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs text-ink-muted">{product.name}</span>
            <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" />
          </div>
          <BuyButton href={buyHref} anim={store.buyButtonStyle} className="w-auto shrink-0 px-6">
            Acheter
          </BuyButton>
        </div>
      </div>

      <PageBackground color={product.pageBg} />
      <TrackView store={store.slug} kind="product" product={product.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {store.metaPixelId ? (
        <PixelEvent
          event="ViewContent"
          data={{
            content_ids: [product.id],
            content_type: "product",
            content_name: product.name,
            value: paid / 10 ** minorUnit(product.currency),
            currency: product.currency,
          }}
        />
      ) : null}
    </>
  );
}

function Trust({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <li className="flex flex-col items-center gap-1.5 text-center">
      <span className="flex size-9 items-center justify-center rounded-full bg-tint text-brand">
        <Icon aria-hidden className="size-[18px]" strokeWidth={2} />
      </span>
      <span className="text-xs font-semibold text-ink-soft">{label}</span>
    </li>
  );
}

/** Logos des moyens de paiement acceptés. */
function PaymentLogos() {
  const codes = ["mtn_bj", "moov_bj", "orange_ci", "airtel_ne", "wave_ci", ...(CARD_ENABLED ? ["card"] : [])];
  const shown = codes.map(findNetwork).filter((n) => n !== null);
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-2 border-t border-line pt-3"
      aria-label={CARD_ENABLED ? "Mobile Money et carte bancaire" : "Mobile Money"}
    >
      {shown.map((n) => (
        <NetworkLogo key={n.code} network={n} size={22} />
      ))}
    </div>
  );
}

function fileIcon(mime: string | null): LucideIcon {
  if (!mime) return FileText;
  if (mime.startsWith("image/")) return FileImage;
  if (mime.startsWith("audio/")) return FileAudio;
  if (mime.startsWith("video/")) return FileVideo;
  if (/zip|rar|7z|tar|compressed/.test(mime)) return FileArchive;
  return FileText;
}

function formatDuration(seconds: number) {
  const m = Math.round(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${Math.max(m, 1)} min`;
}

function Included({ product, outline }: { product: PublicProduct; outline: ProductOutline }) {
  const wrap = (title: string, children: React.ReactNode) => (
    <section aria-label={title} className="flex flex-col gap-3 lg:col-start-1">
      <h2 className="text-[17px] font-bold">{title}</h2>
      {children}
    </section>
  );

  if (product.type === "file" && outline.files.length > 0) {
    const total = outline.files.reduce((s, f) => s + Number(f.size || 0), 0);
    return wrap(
      "Ce que vous recevez",
      <div className="overflow-hidden rounded-card border border-line-strong">
        <ul className="divide-y divide-line">
          {outline.files.map((f, i) => {
            const FileIcon = fileIcon(f.mime);
            return (
              <li key={i} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-tint text-brand">
                  <FileIcon aria-hidden className="size-[18px]" strokeWidth={1.9} />
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium break-all">{f.name}</span>
                <span className="shrink-0 text-xs text-ink-muted tabular-nums">{formatBytes(Number(f.size || 0))}</span>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2 border-t border-line bg-sidebar px-4 py-2.5 text-xs text-ink-muted">
          <Download aria-hidden className="size-3.5" strokeWidth={2.2} />
          {outline.files.length > 1 ? `${outline.files.length} fichiers` : "1 fichier"} · {formatBytes(total)} · téléchargement
          immédiat
        </div>
      </div>,
    );
  }

  if (product.type === "course") {
    const lessons = outline.modules.flatMap((m) => m.lessons);
    if (lessons.length === 0) return null;
    const seconds = lessons.reduce((s, l) => s + (l.duration ?? 0), 0);
    const showModules = outline.modules.length > 1;
    // Numéro de la première leçon de chaque module (numérotation continue).
    const starts = outline.modules.map((_, i) => outline.modules.slice(0, i).reduce((s, m) => s + m.lessons.length, 0));
    return wrap(
      "Programme de la formation",
      <div className="overflow-hidden rounded-card border border-line-strong">
        <div className="flex items-center gap-2 border-b border-line bg-sidebar px-4 py-2.5 text-xs font-medium text-ink-soft">
          <PlayCircle aria-hidden className="size-3.5" strokeWidth={2.2} />
          {lessons.length > 1 ? `${lessons.length} leçons` : "1 leçon"}
          {seconds > 0 ? ` · ${formatDuration(seconds)}` : ""} · accès immédiat
        </div>
        {outline.modules.map((m, mi) => (
          <div key={mi}>
            {showModules ? (
              <div className="border-b border-line px-4 pt-3 pb-2 text-xs font-bold tracking-wide text-ink-muted uppercase">{m.title}</div>
            ) : null}
            <ol className="divide-y divide-line">
              {m.lessons.map((l, li) => {
                const n = starts[mi] + li + 1;
                return (
                  <li key={li} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-bold text-brand tabular-nums">
                      {n}
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-medium">{l.title}</span>
                    {l.preview ? (
                      <span className="shrink-0 rounded-full bg-accent px-2 text-[11px] leading-5 font-bold text-accent-ink">Aperçu</span>
                    ) : null}
                    {l.duration ? <span className="shrink-0 text-xs text-ink-muted tabular-nums">{formatDuration(l.duration)}</span> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>,
    );
  }

  if (product.type === "service") {
    return wrap(
      "Comment ça se passe",
      <ol className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
        {["Vous payez en toute sécurité.", "Vous recevez aussitôt les instructions du vendeur par e-mail.", "Vous convenez ensemble de la suite."].map(
          (step, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-bold text-brand">{i + 1}</span>
              {step}
            </li>
          ),
        )}
      </ol>,
    );
  }

  return null;
}

function ProductSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12 lg:pt-10">
      <div className="aspect-square rounded-panel bg-subtle" />
      <div className="flex flex-col gap-3">
        <div className="h-6 w-32 rounded-full bg-subtle" />
        <div className="h-9 w-4/5 rounded-field bg-subtle" />
        <div className="h-7 w-40 rounded-field bg-subtle" />
        <div className="mt-2 h-[54px] rounded-[12px] bg-subtle" />
      </div>
    </div>
  );
}
