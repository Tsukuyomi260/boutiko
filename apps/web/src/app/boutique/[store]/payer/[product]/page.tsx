import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { Price } from "@/components/storefront/price";
import { getStorefront, getStoreProduct } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

/**
 * Lien de paiement direct. Le formulaire de paiement (SasPay) arrive à l'étape suivante :
 * en attendant, récapitulatif du produit et message clair.
 */
export default function CheckoutPage({ params }: PageProps<"/boutique/[store]/payer/[product]">) {
  return (
    <Suspense fallback={null}>
      <Checkout params={params} />
    </Suspense>
  );
}

async function Checkout({ params }: { params: PageProps<"/boutique/[store]/payer/[product]">["params"] }) {
  const { store: storeSlug, product: productSlug } = await params;
  const [front, product] = await Promise.all([getStorefront(storeSlug), getStoreProduct(storeSlug, productSlug)]);
  if (!front || !product) notFound();
  const base = await storeBasePath(storeSlug);

  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-5 px-4 py-8 sm:px-6">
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
          <span className="line-clamp-2 text-[15px] font-semibold">{product.name}</span>
          <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-panel bg-subtle px-5 py-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-white text-brand">
          <Clock aria-hidden className="size-5" strokeWidth={2} />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-bold">Paiement bientôt disponible</h1>
          <p className="text-sm text-ink-muted">
            {front.store.name} ouvre le paiement en ligne très bientôt (Mobile Money et carte). Revenez dans quelques jours.
          </p>
        </div>
      </div>
    </div>
  );
}
