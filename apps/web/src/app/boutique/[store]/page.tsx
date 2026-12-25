import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StoreHomeView } from "@/components/storefront/store-home";
import { TrackView } from "@/components/storefront/track-view";
import { storeUrl } from "@/lib/links";
import { getStorefront } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

export async function generateMetadata({ params }: PageProps<"/boutique/[store]">): Promise<Metadata> {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) return { title: "Boutique introuvable" };
  const { store } = front;
  const description = store.description || `Découvrez les produits de ${store.name}. Paiement par Mobile Money.`;
  return {
    title: { absolute: store.name },
    description,
    alternates: { canonical: storeUrl(store.slug) },
    openGraph: {
      title: store.name,
      description,
      url: storeUrl(store.slug),
      siteName: store.name,
      type: "website",
      images: store.logoUrl ? [{ url: store.logoUrl }] : undefined,
    },
  };
}

export default function StoreHomePage({ params }: PageProps<"/boutique/[store]">) {
  return (
    <main className="mx-auto w-full max-w-[1128px] flex-1 px-3.5 pt-3.5 sm:px-6 sm:pt-6">
      <Suspense fallback={<div aria-hidden className="h-32 rounded-card bg-black/4 sm:h-48 sm:rounded-panel" />}>
        <StoreHome params={params} />
      </Suspense>
    </main>
  );
}

async function StoreHome({ params }: { params: PageProps<"/boutique/[store]">["params"] }) {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) notFound();
  const { store, products } = front;
  const base = await storeBasePath(slug);

  return (
    <>
      <TrackView store={store.slug} kind="store" />
      <StoreHomeView store={store} products={products} productHref={(productSlug) => `${base}/p/${productSlug}`} />
    </>
  );
}
