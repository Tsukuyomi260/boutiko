import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { BuyBar } from "@/components/storefront/buy-bar";
import { BuyButton } from "@/components/storefront/buy-button";
import { PixelEvent } from "@/components/storefront/meta-pixel";
import { PageBackground } from "@/components/storefront/page-background";
import { Price } from "@/components/storefront/price";
import { ProductCard, ProductCover } from "@/components/storefront/product-card";
import { ProductView } from "@/components/storefront/product-view";
import { TrackView } from "@/components/storefront/track-view";
import { minorUnit } from "@/lib/format";
import { productUrl } from "@/lib/links";
import { COVER_SIZES, LARGE_WIDTHS, picturePath, pictureSources, pictureUrl } from "@/lib/picture";
import { average } from "@/lib/reviews";
import { getStorefront, getStoreProduct, storePages, type PublicProduct } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";
import { DEFAULT_BG } from "@/lib/theme";

/** Page écrite d'avance et servie par le CDN, refaite quand le vendeur la modifie (voir storeTag). */
export const ensureStatic = "navigation";
export const generateStaticParams = async () => (await storePages()).products;

type Props = PageProps<"/boutique/[store]/p/[product]">;

async function load(params: Props["params"]) {
  const { store: param, product: productSlug } = await params;
  const { slug, base } = storeFromParam(param);
  const [front, product] = await Promise.all([getStorefront(slug), getStoreProduct(slug, productSlug)]);
  return front && product ? { ...front, product, base } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load(params);
  if (!page) return { title: "Produit introuvable" };
  const { store, product } = page;
  const description = product.summary || `${product.name}, par ${store.name}. Paiement par Mobile Money.`;
  const url = productUrl(store.slug, product.slug);
  // Aperçu du lien sur WhatsApp et Facebook : en JPEG, lu partout, et assez léger pour être toujours affiché.
  const path = product.coverUrl ? picturePath(product.coverUrl) : null;
  const cover = path ? new URL(pictureUrl(path, 800, "jpg"), url).href : product.coverUrl;
  return {
    title: { absolute: `${product.name} · ${store.name}` },
    description,
    alternates: { canonical: url },
    openGraph: { title: product.name, description, url, siteName: store.name, type: "website", images: cover ? [{ url: cover }] : undefined },
    twitter: { card: cover ? "summary_large_image" : "summary", title: product.name, description },
  };
}

/** Barre du navigateur : la teinte de l'en-tête sur téléphone, le fond de la page sur ordinateur. */
export async function generateViewport({ params }: Props): Promise<Viewport> {
  const page = await load(params);
  const background = page?.product.pageBg ?? page?.store.bgColor ?? DEFAULT_BG;
  const tone = page?.product.look?.tone;
  return {
    themeColor: tone
      ? [
          { media: "(max-width: 1023px)", color: tone },
          { media: "(min-width: 1024px)", color: background },
        ]
      : background,
  };
}

export default async function ProductPage({ params }: Props) {
  const page = await load(params);
  if (!page) notFound();
  const { store, product, products, base } = page;
  const buyHref = `${base}/payer/${product.slug}`;
  const free = (product.promo ?? product.base) === 0;
  // Autres produits : seulement si le vendeur l'a activé (Paramètres → Apparence).
  const others = store.showOtherProducts ? products.filter((p) => p.id !== product.id).slice(0, 4) : [];
  preloadCover(product.coverUrl);

  return (
    <main className="flex-1">
      <PageBackground color={product.pageBg} />
      <ProductView store={store} product={product} reviews={product.reviews} buyHref={buyHref} storeHref={base || "/"} />

      {others.length > 0 ? (
        <section aria-labelledby="more-title" className="mx-auto flex w-full max-w-[1128px] flex-col gap-6 px-3.5 pt-14 sm:px-6 lg:pt-[72px]">
          <h2 id="more-title" className="px-1.5 text-[26px] leading-[1.15] font-bold tracking-[-0.038em] text-balance sm:px-0 lg:text-[30px]">
            Autres produits de {store.name}
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:grid-cols-4">
            {others.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} href={`${base}/p/${p.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <BuyBar>
        {product.coverUrl ? <ProductCover type={product.type} url={product.coverUrl} thumb className="size-[46px] rounded-[14px]" /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] text-ink-muted">{product.name}</span>
          <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" short discount={false} className="flex-nowrap whitespace-nowrap" />
        </div>
        <BuyButton href={buyHref} anim={store.buyButtonStyle} size="h-[52px] shrink-0 px-5 text-base">
          {free ? "Recevoir" : "Acheter"}
        </BuyButton>
      </BuyBar>

      <TrackView store={store.slug} kind="product" product={product.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(product, store)).replace(/</g, "\\u003c") }} />
      {store.metaPixelId ? (
        <PixelEvent
          event="ViewContent"
          data={{
            content_ids: [product.id],
            content_type: "product",
            content_name: product.name,
            value: (product.promo ?? product.base) / 10 ** minorUnit(product.currency),
            currency: product.currency,
          }}
        />
      ) : null}
    </main>
  );
}

/** La couverture est ce que l'acheteur attend : demandée dès la première ligne de la page, avant les scripts. */
function preloadCover(url: string | null) {
  const [avif] = url ? pictureSources(url, LARGE_WIDTHS) : [];
  if (avif) preload(url!, { as: "image", type: avif.type, imageSrcSet: avif.srcSet, imageSizes: COVER_SIZES, fetchPriority: "high" });
}

/** Le produit, son prix et ses avis, pour les moteurs de recherche. */
function structuredData(product: PublicProduct, store: { name: string; slug: string }) {
  const { reviews } = product;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.summary ?? undefined,
    image: product.coverUrl ?? undefined,
    brand: { "@type": "Brand", name: store.name },
    offers: {
      "@type": "Offer",
      price: (product.promo ?? product.base) / 10 ** minorUnit(product.currency),
      priceCurrency: product.currency,
      availability: "https://schema.org/InStock",
      url: productUrl(store.slug, product.slug),
    },
    ...(reviews.count > 0
      ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: average(reviews), ratingCount: reviews.count },
          review: reviews.latest
            .filter((r) => r.comment)
            .slice(0, 5)
            .map((r) => ({
              "@type": "Review",
              author: { "@type": "Person", name: r.author },
              datePublished: r.at.slice(0, 10),
              reviewBody: r.comment,
              reviewRating: { "@type": "Rating", ratingValue: r.rating },
            })),
        }
      : {}),
  };
}
