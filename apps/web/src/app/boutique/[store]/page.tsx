import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Package } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { TrackView } from "@/components/storefront/track-view";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { StoreAvatar } from "@/components/store/store-avatar";
import { storeUrl } from "@/lib/links";
import { getStorefront } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

export async function generateMetadata({ params }: PageProps<"/boutique/[store]">): Promise<Metadata> {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) return { title: "Boutique introuvable" };
  const { store } = front;
  const description = store.description || `Découvrez les produits de ${store.name}. Paiement par Mobile Money ou carte.`;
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
    <Suspense fallback={null}>
      <StoreHome params={params} />
    </Suspense>
  );
}

async function StoreHome({ params }: { params: PageProps<"/boutique/[store]">["params"] }) {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) notFound();
  const { store, products } = front;
  const base = await storeBasePath(slug);

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-8 px-4 py-8 sm:px-6 lg:gap-10 lg:py-12">
      <TrackView store={store.slug} kind="store" />
      <section className="flex flex-col items-center gap-4 text-center motion-safe:animate-rise">
        <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={80} />
        <div className="flex flex-col gap-2">
          <h1 className="flex items-center justify-center gap-2 text-[26px] leading-tight font-bold tracking-[-0.02em] lg:text-[32px]">
            {store.name}
            <VerifiedBadge size={24} />
          </h1>
          {store.description ? (
            <p className="mx-auto max-w-[560px] text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{store.description}</p>
          ) : null}
        </div>
        <span className="h-1 w-12 rounded-full" style={{ background: "var(--store)" }} aria-hidden />
      </section>

      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-subtle text-ink-muted">
            <Package aria-hidden className="size-5" strokeWidth={1.8} />
          </span>
          <p className="text-sm text-ink-muted">Aucun produit en vente pour le moment. Revenez bientôt !</p>
        </div>
      ) : (
        <section aria-labelledby="products-title" className="flex flex-col gap-4">
          <h2 id="products-title" className="text-[17px] font-bold">
            {products.length > 1 ? `${products.length} produits` : "1 produit"}
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:grid-cols-3">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} href={`${base}/p/${p.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
