import Link from "next/link";
import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { Stars } from "@/components/ui/stars";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { average, formatRating, reviewCount, reviewDate, type PublicReview, type Rating, type Reviews } from "@/lib/reviews";
import { Rows } from "./parts";

/** En dessous, le détail par étoile n'apprend rien de plus que la moyenne. */
const BARS_FROM = 5;
const VISIBLE_REVIEWS = 4;

/** « ★★★★★ 4,8 · 12 avis » : mène aux avis, plus bas dans la page (sauf s'il n'y a que des notes). */
export function RatingLink({ rating, linked = true, className }: { rating: Rating; linked?: boolean; className?: string }) {
  const value = average(rating);
  const cls = cn("-my-1.5 inline-flex h-11 items-center gap-2 rounded-full px-2 text-[15px]", className);
  const content = (
    <>
      <Stars value={value} size={18} />
      <strong aria-hidden className="font-semibold">
        {formatRating(value)}
      </strong>
      <span className={cn("text-ink-muted", linked && "underline decoration-field underline-offset-4")}>{reviewCount(rating.count)}</span>
    </>
  );
  return linked ? (
    <a href="#avis" className={cn("pressable", cls)}>
      {content}
    </a>
  ) : (
    <span className={cls}>{content}</span>
  );
}

/** Moyenne, détail par étoile, puis les commentaires. */
export function ReviewsBlock({ reviews, storeName }: { reviews: Reviews; storeName: string }) {
  return (
    <>
      <RatingSummary reviews={reviews} />
      {reviews.latest.length > 0 ? (
        <Rows
          className="gap-5"
          visible={VISIBLE_REVIEWS}
          more={(n) => (n > 1 ? `Lire les ${n} autres avis` : "Lire l'autre avis")}
          rows={reviews.latest.map((r) => (
            <ReviewRow key={r.id} review={r} storeName={storeName} />
          ))}
        />
      ) : null}
      <p className="text-[13.5px] text-pretty text-ink-muted">Seules les personnes qui ont acheté peuvent donner leur avis, depuis le lien reçu par e-mail.</p>
    </>
  );
}

/** « 4,8 » en grand et, à partir de cinq avis, le nombre de notes à 5, 4, 3, 2 et 1 étoiles. */
export function RatingSummary({ reviews, className }: { reviews: Reviews; className?: string }) {
  const value = average(reviews);
  return (
    <div className={cn("flex flex-col gap-5 @lg:flex-row @lg:items-center @lg:gap-10", className)}>
      <div className="flex items-center gap-4">
        <span aria-hidden className="text-[50px] leading-none font-bold tracking-[-0.05em]">
          {formatRating(value)}
        </span>
        <span className="flex flex-col gap-1.5">
          <Stars value={value} size={22} />
          <span className="text-[14.5px] text-ink-muted">{reviewCount(reviews.count)}</span>
        </span>
      </div>
      {reviews.count >= BARS_FROM ? (
        <ul className="flex min-w-0 flex-1 flex-col gap-2">
          {[5, 4, 3, 2, 1].map((n) => {
            const count = reviews.stars[n - 1];
            return (
              <li key={n} className="flex items-center gap-2.5 text-[13.5px]">
                <span className="flex w-7 shrink-0 items-center gap-1 font-semibold">
                  {n}
                  <Star aria-hidden className="size-3.5 fill-star text-star" strokeWidth={2} />
                  <span className="sr-only">étoiles :</span>
                </span>
                <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-black/6">
                  <span className="block h-full rounded-full bg-star" style={{ width: `${(count / reviews.count) * 100}%` }} />
                </span>
                <span className="w-7 shrink-0 text-right text-ink-muted">{formatNumber(count)}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function ReviewRow({ review: r, storeName }: { review: PublicReview; storeName: string }) {
  return (
    <li className="flex flex-col gap-2 border-t border-line pt-5">
      <div className="flex items-center justify-between gap-3">
        <Stars value={r.rating} size={17} />
        <time dateTime={r.at} className="text-[13.5px] text-ink-muted">
          {reviewDate(r.at)}
        </time>
      </div>
      {r.comment ? <ReviewText>{r.comment}</ReviewText> : <p className="text-[15px] text-ink-muted italic">Commentaire masqué par le vendeur.</p>}
      <span className="text-[14.5px] font-semibold">{r.author}</span>
      {r.reply ? <SellerReply storeName={storeName}>{r.reply}</SellerReply> : null}
    </li>
  );
}

/** Texte écrit par quelqu'un : ses retours à la ligne comptent, un mot trop long se coupe. */
export function ReviewText({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[15.5px] leading-relaxed wrap-anywhere whitespace-pre-line", className)}>{children}</p>;
}

export function SellerReply({ storeName, children }: { storeName: string; children: ReactNode }) {
  return (
    <div className="mt-1 flex flex-col gap-1 rounded-[18px] bg-tint px-4 py-3.5">
      <strong className="text-[13.5px] font-semibold">Réponse de {storeName}</strong>
      <ReviewText className="text-[15px]">{children}</ReviewText>
    </div>
  );
}

/** Accueil de la boutique : les derniers commentaires, chacun avec son produit. */
export function StoreReviews({ reviews, productHref }: { reviews: PublicReview[]; productHref?: (slug: string) => string }) {
  return (
    <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @xl:gap-4 @4xl:grid-cols-3">
      {reviews.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 rounded-card border border-line-strong bg-white p-[18px] @max-xl:nth-[n+4]:hidden @4xl:p-6">
          <Stars value={r.rating} size={18} />
          <ReviewText className="line-clamp-5">{r.comment}</ReviewText>
          <span className="mt-auto flex min-w-0 flex-col pt-1 text-[14.5px]">
            <span className="font-semibold">{r.author}</span>
            {r.slug && productHref ? (
              <Link href={productHref(r.slug)} className="-mb-3 truncate pt-1 pb-3 text-ink-muted underline decoration-field underline-offset-4 hover:text-ink">
                {r.product}
              </Link>
            ) : (
              <span className="truncate text-ink-muted">{r.product}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
