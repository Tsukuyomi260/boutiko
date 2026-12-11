import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { Price } from "@/components/storefront/price";
import { PageBackground } from "@/components/storefront/page-background";
import { TrackView } from "@/components/storefront/track-view";
import { getStorefront, getStoreProduct } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

/** Lien de paiement direct : récapitulatif + formulaire (Mobile Money ou carte). */
export default function CheckoutPage({ params }: PageProps<"/boutique/[store]/payer/[product]">) {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <Checkout params={params} />
    </Suspense>
  );
}

async function Checkout({ params }: { params: PageProps<"/boutique/[store]/payer/[product]">["params"] }) {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) notFound();
  const base = await storeBasePath(storeSlug);
  const paid = product.promo ?? product.base;

  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-5 px-4 pt-5 pb-12 sm:px-6 lg:pt-10">
      <Link
        href={`${base}/p/${product.slug}`}
        className="pressable -ml-1 flex w-fit items-center gap-1.5 rounded-field px-1 py-1 text-sm font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2.2} />
        Voir le produit
      </Link>

      <div className="flex items-center gap-3 rounded-card border border-line-strong p-3">
        <div className="size-16 shrink-0 overflow-hidden rounded-[12px] bg-tint">
          {product.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.coverUrl} alt="" className="size-full object-cover" />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-[15px] leading-snug font-semibold">{product.name}</span>
          <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" />
        </div>
      </div>

      <PageBackground color={product.pageBg} />
      <TrackView store={storeSlug} kind="checkout" product={product.slug} />
      <CheckoutForm
        storeSlug={storeSlug}
        basePath={base}
        defaultCountry={front.store.country}
        anim={front.store.buyButtonStyle}
        product={{ id: product.id, slug: product.slug, name: product.name, amount: paid, currency: product.currency }}
      />

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
        <ShieldCheck aria-hidden className="size-3.5" strokeWidth={2.2} />
        Vendu par {front.store.name} · Paiement sécurisé Mobile Money
      </p>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div aria-hidden className="mx-auto flex w-full max-w-[520px] flex-col gap-5 px-4 pt-5 sm:px-6 lg:pt-10">
      <div className="h-6 w-32 rounded-field bg-subtle" />
      <div className="h-[90px] rounded-card bg-subtle" />
      <div className="h-[360px] rounded-panel bg-subtle" />
    </div>
  );
}
