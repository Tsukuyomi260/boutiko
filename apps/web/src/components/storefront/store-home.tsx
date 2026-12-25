import { Package } from "lucide-react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import type { Rating, Reviews } from "@/lib/reviews";
import { initials } from "@/lib/slug";
import type { PublicProductCard, PublicStore } from "@/lib/storefront";
import { NetworkRow } from "./network-logo";
import { FeaturedProduct, ProductCard } from "./product-card";
import { RatingLink, StoreReviews } from "./reviews";
import { VerifiedBadge } from "./verified-badge";

type StoreHomeViewProps = {
  store: Pick<PublicStore, "name" | "description" | "logoUrl" | "accentColor">;
  products: PublicProductCard[];
  /** Avis des acheteurs. Absents dans l'aperçu du vendeur. */
  reviews?: Reviews;
  /** Adresse d'un produit. Absente dans l'aperçu du vendeur : les cartes ne mènent nulle part. */
  productHref?: (slug: string) => string;
};

/**
 * Page d'accueil d'une boutique : la même en ligne et dans l'aperçu du vendeur.
 * Les tailles suivent la largeur du conteneur (`@…`), pas celle de l'écran : dans un cadre de
 * téléphone, elle s'affiche comme sur un téléphone.
 */
export function StoreHomeView({ store, products, reviews, productHref }: StoreHomeViewProps) {
  const comments = reviews?.latest.filter((r) => r.comment).slice(0, 6) ?? [];
  return (
    <div className="@container">
      <Identity store={store} rating={reviews?.count ? reviews : undefined} linked={comments.length > 0} />
      <section aria-label="Produits" className="pt-8 @4xl:pt-11">
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Bientôt en vente">
            Les premiers produits arrivent. Revenez vite&nbsp;!
          </EmptyState>
        ) : products.length === 1 ? (
          <FeaturedProduct product={products[0]} href={productHref?.(products[0].slug)} />
        ) : (
          <ul className={cn("mx-auto grid grid-cols-2 gap-x-3 gap-y-6 @xl:gap-x-5 @xl:gap-y-8", products.length === 2 ? "max-w-[720px]" : products.length === 3 ? "@xl:grid-cols-3" : "@xl:grid-cols-3 @4xl:grid-cols-4")}>
            {products.map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} href={productHref?.(p.slug)} eager={i < 2} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {comments.length > 0 ? (
        <section id="avis" aria-labelledby="reviews-title" className="flex scroll-mt-4 flex-col gap-4 pt-11 @4xl:gap-5 @4xl:pt-14">
          <h2 id="reviews-title" className="px-1 text-xl font-semibold tracking-[-0.03em] @4xl:text-2xl">
            Avis des acheteurs
          </h2>
          <StoreReviews reviews={comments} productHref={productHref} />
        </section>
      ) : null}
    </div>
  );
}

/** La boutique en grand : bandeau à sa couleur, logo, nom, présentation, moyens de paiement. */
function Identity({ store, rating, linked }: { store: StoreHomeViewProps["store"]; rating?: Rating; linked: boolean }) {
  return (
    <section className="flex flex-col items-center text-center">
      <StoreBanner name={store.name} className="h-32 w-full rounded-card @xl:h-44 @xl:rounded-panel @4xl:h-52 @4xl:short:h-40" markClassName="text-[210px] @xl:right-4 @xl:text-[320px]" />
      <span className="relative -mt-[52px] rounded-[40px] bg-[var(--sf-bg)] p-1.5">
        <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={92} />
      </span>
      <h1 className="mt-2.5 max-w-full text-[27px] leading-tight font-bold tracking-[-0.035em] text-balance break-words @4xl:text-[34px]">
        <VerifiedName name={store.name} badge={25} />
      </h1>
      {rating ? <RatingLink rating={rating} linked={linked} className="mt-0.5 -mb-0.5" /> : null}
      {store.description ? (
        <p className="mt-1.5 max-w-[560px] text-[15.5px] leading-relaxed text-pretty break-words whitespace-pre-line text-ink-soft">{store.description}</p>
      ) : null}
      <NetworkRow size={32} className="mt-4" />
    </section>
  );
}

/** Bandeau à la couleur de la boutique (`--store`), avec ses initiales en filigrane. */
export function StoreBanner({ name, className, markClassName }: { name: string; className?: string; markClassName?: string }) {
  return (
    <div aria-hidden className={cn("relative overflow-hidden bg-[var(--store)]", className)}>
      <span className={cn("absolute -right-3 -bottom-[0.27em] leading-none font-bold tracking-[-0.09em] text-white/9 select-none", markClassName)}>{initials(name)}</span>
    </div>
  );
}

/** Nom suivi de la pastille « vendeur certifié », qui reste collée au dernier mot. */
export function VerifiedName({ name, badge }: { name: string; /** Taille de la pastille en px. */ badge: number }) {
  return (
    <>
      {name}
      {/* U+2060 : pas de retour à la ligne entre le nom et la pastille. */}
      {"\u2060"}
      <VerifiedBadge size={badge} className="ml-2 inline-block align-[-0.08em]" />
    </>
  );
}
