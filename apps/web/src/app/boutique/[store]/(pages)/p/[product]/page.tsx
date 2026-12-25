import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BuyBar } from "@/components/storefront/buy-bar";
import { BuyButton } from "@/components/storefront/buy-button";
import { PixelEvent } from "@/components/storefront/meta-pixel";
import { PageBackground } from "@/components/storefront/page-background";
import { Price } from "@/components/storefront/price";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductView } from "@/components/storefront/product-view";
import { TrackView } from "@/components/storefront/track-view";
import { minorUnit } from "@/lib/format";
import { productUrl } from "@/lib/links";
import { getStorefront, getStoreProduct } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

type Params = PageProps<"/boutique/[store]/p/[product]">["params"];

export async function generateMetadata({ params }: PageProps<"/boutique/[store]/p/[product]">): Promise<Metadata> {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) return { title: "Produit introuvable" };
  const description = product.summary || `${product.name}, par ${front.store.name}. Paiement par Mobile Money.`;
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
      <ProductPageContent params={params} />
    </Suspense>
  );
}

async function ProductPageContent({ params }: { params: Params }) {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) notFound();
  const { store } = front;
  const base = await storeBasePath(storeSlug);
  const buyHref = `${base}/payer/${product.slug}`;
  const paid = product.promo ?? product.base;
  // Autres produits : seulement si le vendeur l'a activé (Paramètres → Apparence).
  const others = store.showOtherProducts ? front.products.filter((p) => p.id !== product.id).slice(0, 4) : [];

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
      <ProductView store={store} product={product} buyHref={buyHref} storeHref={base || "/"} />

      {others.length > 0 ? (
        <section aria-labelledby="more-title" className="mx-auto flex w-full max-w-[1128px] flex-col gap-5 px-3.5 pt-12 sm:px-6 lg:pt-16">
          <h2 id="more-title" className="px-1 text-xl font-semibold tracking-[-0.03em] lg:text-2xl">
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
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] text-ink-muted">{product.name}</span>
          <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" discount={false} />
        </div>
        <BuyButton href={buyHref} anim={store.buyButtonStyle} className="h-[52px] w-auto shrink-0 text-base">
          Acheter
        </BuyButton>
      </BuyBar>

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

function ProductSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid w-full max-w-[1128px] grid-cols-1 gap-5 px-3.5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-9 lg:pt-2">
      <div className="aspect-square rounded-card bg-black/4 lg:rounded-panel" />
      <div className="flex flex-col items-center gap-3.5 lg:pt-7">
        <div className="h-[30px] w-40 rounded-full bg-black/4" />
        <div className="h-9 w-4/5 rounded-full bg-black/4" />
        <div className="h-8 w-44 rounded-full bg-black/4" />
        <div className="mt-1 h-14 w-full rounded-full bg-black/4" />
      </div>
    </div>
  );
}
