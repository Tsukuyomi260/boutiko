import Link from "next/link";
import { CalendarCheck, FileText, PlayCircle } from "lucide-react";
import type { PublicProductCard } from "@/lib/storefront";
import { Price } from "./price";

const ICONS = { file: FileText, course: PlayCircle, service: CalendarCheck };

/** Vignette produit de la boutique : image carrée, nom, prix. */
export function ProductCard({ product, href }: { product: PublicProductCard; href: string }) {
  const Icon = ICONS[product.type];
  return (
    <Link href={href} className="pressable flex flex-col gap-2.5 rounded-card">
      <div className="relative aspect-square overflow-hidden rounded-card border border-line bg-tint">
        {product.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.coverUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-brand">
            <Icon aria-hidden className="size-10" strokeWidth={1.4} />
          </span>
        )}
      </div>
      <div className="flex flex-col items-center gap-1 px-0.5 text-center">
        <span className="line-clamp-2 text-[15px] leading-snug font-semibold text-balance">{product.name}</span>
        <Price base={product.base} promo={product.promo} currency={product.currency} size="sm" className="justify-center" />
      </div>
    </Link>
  );
}
