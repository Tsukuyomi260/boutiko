import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checkout } from "@/components/storefront/checkout";
import { PageBackground } from "@/components/storefront/page-background";
import { TrackView } from "@/components/storefront/track-view";
import { getStorefront, getStoreProduct, storePages } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

/** Page écrite d'avance : la page de vente la charge en avance, le bouton « Acheter » l'ouvre aussitôt. */
export const ensureStatic = "navigation";
export const generateStaticParams = async () => (await storePages()).products;

/** Lien de paiement direct : commande et paiement Mobile Money sur une seule page. */
export default async function CheckoutPage({ params }: PageProps<"/boutique/[store]/payer/[product]">) {
  const { store: param, product: productSlug } = await params;
  const { slug, base } = storeFromParam(param);
  const [front, product] = await Promise.all([getStorefront(slug), getStoreProduct(slug, productSlug)]);
  if (!front || !product) notFound();
  const { store } = front;

  return (
    <>
      <PageBackground color={product.pageBg} />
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
        basePath={base}
        storeCountry={store.country}
      />
      <TrackView store={store.slug} kind="checkout" product={product.slug} />
    </>
  );
}
