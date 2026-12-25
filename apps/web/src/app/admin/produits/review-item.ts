import type { AdminProduct } from "@/lib/admin-data";
import type { StoreDates } from "@/lib/dates";

/** Un produit et ses dates, écrites sur le serveur. */
export type ReviewItem = AdminProduct & {
  /** « Hier », « 22 déc. » */
  day: string;
  /** « publié le 22 déc. », « créé le 22 déc. » */
  when: string;
};

export function toReviewItem(p: AdminProduct, dates: StoreDates): ReviewItem {
  return {
    ...p,
    day: dates.shortDay(p.publishedAt ?? p.createdAt),
    when: p.publishedAt ? `publié le ${dates.date(p.publishedAt)}${p.status === "draft" ? ", puis retiré" : ""}` : `créé le ${dates.date(p.createdAt)}`,
  };
}
