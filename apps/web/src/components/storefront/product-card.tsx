import Link from "next/link";
import { ArrowRight, CalendarCheck, FileText, PlayCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Picture } from "@/components/ui/picture";
import { RatingTag } from "@/components/ui/stars";
import { cn } from "@/lib/cn";
import { COVER_SIZES, LARGE_WIDTHS } from "@/lib/picture";
import type { ProductType } from "@/lib/products";
import type { PublicProductCard } from "@/lib/storefront";
import { DiscountPill, Price } from "./price";

const ICONS = { file: FileText, course: PlayCircle, service: CalendarCheck };

type CoverProps = {
  type: ProductType;
  url: string | null;
  /** Vignette de moins de 100 px. */
  thumb?: boolean;
  /** Pleine largeur sur téléphone. */
  large?: boolean;
  /** Visible dès l'arrivée sur la page. */
  eager?: boolean;
  className?: string;
  iconClassName?: string;
};

/** Largeur d'une carte de la grille : deux par ligne sur téléphone, quatre sur ordinateur. */
const CARD_WIDTHS = [240, 480, 750] as const;
const CARD_SIZES = "(min-width: 1024px) 262px, (min-resolution: 2.5dppx) 36vw, 46vw";

/** Couverture carrée d'un produit, ou l'icône de son type sur la couleur de la boutique. */
export function ProductCover({ type, url, thumb, large, eager, className, iconClassName }: CoverProps) {
  const Icon = ICONS[type];
  return (
    <span className={cn("relative flex aspect-square shrink-0 items-center justify-center overflow-hidden bg-[var(--store-tint)] text-[var(--store)]", className)}>
      {url ? (
        <Picture
          src={url}
          alt=""
          widths={thumb ? [240] : large ? LARGE_WIDTHS : CARD_WIDTHS}
          sizes={thumb ? undefined : large ? COVER_SIZES : CARD_SIZES}
          eager={eager}
          className="size-full object-cover"
        />
      ) : (
        <Icon aria-hidden className={cn("size-10", iconClassName)} strokeWidth={1.4} />
      )}
    </span>
  );
}

/** Lien vers le produit ; simple bloc dans l'aperçu du vendeur, où rien ne mène nulle part. */
function CardLink({ href, className, children }: { href?: string; className: string; children: ReactNode }) {
  return href ? (
    // Page du produit chargée d'avance : elle s'ouvre au toucher, même sur un réseau lent.
    <Link href={href} prefetch className={cn("pressable", className)}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

type CardProps = { product: PublicProductCard; href?: string; /** Parmi les premières de la page. */ eager?: boolean };

/** Vignette produit de la boutique : image carrée, nom, prix. */
export function ProductCard({ product, href, eager }: CardProps) {
  const { base, promo } = product;
  return (
    <CardLink href={href} className="flex flex-col gap-4 rounded-card">
      <span className="relative block">
        <ProductCover type={product.type} url={product.coverUrl} eager={eager} className="rounded-card" />
        {/* À cheval sur le bord : la pastille ne cache pas le titre de la couverture. */}
        {promo != null && promo < base ? <DiscountPill base={base} promo={promo} className="absolute bottom-0 left-1/2 h-[30px] -translate-x-1/2 translate-y-1/2 border-[3px] border-[var(--sf-bg)] bg-clip-padding" /> : null}
      </span>
      <span className="flex flex-col items-center gap-1 px-1 text-center">
        <span className="line-clamp-2 text-base leading-snug font-semibold tracking-[-0.02em] text-balance">{product.name}</span>
        <Price base={base} promo={promo} currency={product.currency} size="sm" short discount={false} className="justify-center" />
        {product.rating ? <RatingTag rating={product.rating} /> : null}
      </span>
    </CardLink>
  );
}

/** Boutique à produit unique : il prend toute la place, avec son résumé et un bouton. */
export function FeaturedProduct({ product, href }: CardProps) {
  return (
    <CardLink href={href} className="grid grid-cols-1 rounded-panel border border-line-strong bg-white p-3 hover:border-field @xl:grid-cols-2 @xl:p-4 @4xl:grid-cols-[440px_minmax(0,1fr)]">
      <ProductCover type={product.type} url={product.coverUrl} large eager className="rounded-card" iconClassName="size-16" />
      <span className="flex flex-col items-center justify-center gap-3 px-3 pt-5 pb-3 text-center @xl:px-8 @xl:py-4">
        <strong className="line-clamp-3 text-[25px] leading-[1.16] font-bold tracking-[-0.035em] text-balance break-words @4xl:text-[32px]">{product.name}</strong>
        {product.rating ? <RatingTag rating={product.rating} className="text-[14.5px]" /> : null}
        {product.summary ? <span className="line-clamp-3 max-w-[420px] text-base leading-relaxed text-pretty break-words text-ink-soft">{product.summary}</span> : null}
        <Price base={product.base} promo={product.promo} currency={product.currency} size="md" className="justify-center" />
        <span className="mt-2 flex h-[52px] w-full max-w-[340px] items-center justify-center gap-2.5 rounded-full bg-[var(--store)] text-base font-bold text-white">
          Voir le produit
          <ArrowRight aria-hidden className="size-5" strokeWidth={2.4} />
        </span>
      </span>
    </CardLink>
  );
}
