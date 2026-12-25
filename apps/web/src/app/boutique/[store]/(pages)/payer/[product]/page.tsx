import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Checkout } from "@/components/storefront/checkout";
import { PageBackground } from "@/components/storefront/page-background";
import { TrackView } from "@/components/storefront/track-view";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { getStorefront, getStoreProduct } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

/** Lien de paiement direct : commande et paiement Mobile Money sur une seule page. */
export default function CheckoutPage({ params }: PageProps<"/boutique/[store]/payer/[product]">) {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutContent params={params} />
    </Suspense>
  );
}

async function CheckoutContent({ params }: { params: PageProps<"/boutique/[store]/payer/[product]">["params"] }) {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) notFound();
  const { store } = front;

  // Pays de l'acheteur d'après sa connexion (en-tête posé par Vercel), sinon celui de la boutique.
  const here = (await headers()).get("x-vercel-ip-country");
  const country = PAY_COUNTRIES.some((c) => c.code === here) ? here : store.country;

  return (
    <>
      <PageBackground color={product.pageBg} />
      <TrackView store={storeSlug} kind="checkout" product={product.slug} />
      <Checkout
        store={{ slug: store.slug, name: store.name, buyButtonStyle: store.buyButtonStyle }}
        product={{
          id: product.id,
          slug: product.slug,
          type: product.type,
          name: product.name,
          coverUrl: product.coverUrl,
          base: product.base,
          promo: product.promo,
          currency: product.currency,
        }}
        basePath={await storeBasePath(storeSlug)}
        country={country}
      />
    </>
  );
}

function CheckoutSkeleton() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-[1128px] px-3.5 sm:px-6">
      <div className="flex h-14 items-center gap-3 lg:h-[72px]">
        <div className="size-11 rounded-full bg-black/4" />
        <div className="h-7 w-36 rounded-full bg-black/4" />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 pt-2 lg:grid-cols-[minmax(0,1fr)_400px] lg:pt-1">
        <div className="h-[152px] rounded-card bg-black/4 lg:order-last lg:h-[270px] lg:rounded-panel" />
        <div className="h-[560px] rounded-card bg-black/4 lg:rounded-panel" />
      </div>
    </div>
  );
}
