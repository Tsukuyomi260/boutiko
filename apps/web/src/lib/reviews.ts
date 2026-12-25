import { formatNumber } from "@/lib/format";

/** Longueur d'un commentaire ou d'une réponse (la même que dans la base). */
export const REVIEW_MAX = 1000;

/** Nombre d'avis et total de leurs étoiles : la moyenne s'en déduit. */
export type Rating = { count: number; sum: number };

export type PublicReview = {
  id: string;
  rating: number;
  /** « Awa K. » */
  author: string;
  at: string;
  /** null : commentaire masqué par le vendeur. */
  comment: string | null;
  reply: string | null;
  product: string;
  /** null : produit retiré de la vente. */
  slug: string | null;
};

/** Avis d'une boutique ou d'un produit. `stars` : combien de notes à 1, 2, 3, 4 et 5 étoiles. `latest` : derniers commentaires. */
export type Reviews = Rating & { stars: number[]; latest: PublicReview[] };

/** Compte et total à partir du détail par étoile. */
export const ratingOf = (stars: number[]): Rating => ({
  count: stars.reduce((total, n) => total + n, 0),
  sum: stars.reduce((total, n, i) => total + n * (i + 1), 0),
});

/** Moyenne au dixième : 4.8 */
export const average = ({ count, sum }: Rating) => (count ? Math.round((sum / count) * 10) / 10 : 0);

/** « 4,8 », « 5,0 » */
export const formatRating = (value: number) => value.toFixed(1).replace(".", ",");

/** « 12 avis » */
export const reviewCount = (count: number) => `${formatNumber(count)}\u00a0avis`;

const dayFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
/** « 25 décembre 2026 » */
export const reviewDate = (iso: string) => dayFormat.format(new Date(iso));
