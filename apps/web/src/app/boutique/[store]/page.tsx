import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreHomeView } from "@/components/storefront/store-home";
import { TrackView } from "@/components/storefront/track-view";
import { storeUrl } from "@/lib/links";
import { getStorefront, storePages } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";

/** Page écrite d'avance et servie par le CDN, refaite quand le vendeur la modifie (voir storeTag). */
export const ensureStatic = "navigation";
export const generateStaticParams = async () => (await storePages()).stores;

export async function generateMetadata({ params }: PageProps<"/boutique/[store]">): Promise<Metadata> {
  const front = await getStorefront(storeFromParam((await params).store).slug);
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

export default async function StoreHomePage({ params }: PageProps<"/boutique/[store]">) {
  const { slug, base } = storeFromParam((await params).store);
  const front = await getStorefront(slug);
  if (!front) notFound();
  const { store, products, reviews } = front;

  return (
    <main className="mx-auto w-full max-w-[1128px] flex-1 px-3.5 pt-3.5 sm:px-6 sm:pt-6">
      <StoreHomeView store={store} products={products} reviews={reviews} productHref={(productSlug) => `${base}/p/${productSlug}`} />
      <TrackView store={store.slug} kind="store" />
    </main>
  );
}
