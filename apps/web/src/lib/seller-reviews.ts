import "server-only";
import { ratingOf, type Reviews } from "@/lib/reviews";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const REVIEWS_PER_PAGE = 20;

export type SellerReview = {
  id: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  author: string;
  reply: string | null;
  at: string;
  product: string;
  orderNumber: number;
};

type Row = {
  id: string;
  rating: number;
  comment: string | null;
  comment_hidden: boolean;
  author_name: string;
  reply: string | null;
  created_at: string;
  products: { name: string };
  orders: { number: number };
};

/** Avis reçus par la boutique : la moyenne, une page de la liste, et le nombre de clients à qui en demander un. */
export async function getSellerReviews(store: MyStore, page: number): Promise<{ summary: Reviews; rows: SellerReview[]; toAsk: number }> {
  const supabase = await createClient();
  const from = (page - 1) * REVIEWS_PER_PAGE;
  const [summary, list, requests] = await Promise.all([
    supabase.rpc("public_reviews", { p_store: store.id, p_limit: 1 }),
    supabase
      .from("product_reviews")
      .select("id, rating, comment, comment_hidden, author_name, reply, created_at, products(name), orders(number)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .range(from, from + REVIEWS_PER_PAGE - 1),
    supabase.rpc("review_requests", { p_store: store.id }),
  ]);
  const error = summary.error ?? list.error ?? requests.error;
  if (error) throw new Error(`Lecture des avis impossible : ${error.message}`);

  const { stars, latest } = summary.data as Pick<Reviews, "stars" | "latest">;
  return {
    summary: { ...ratingOf(stars), stars, latest },
    rows: (list.data as unknown as Row[]).map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      hidden: r.comment_hidden,
      author: r.author_name,
      reply: r.reply,
      at: r.created_at,
      product: r.products.name,
      orderNumber: r.orders.number,
    })),
    toAsk: new Set((requests.data as { customer_id: string }[]).map((r) => r.customer_id)).size,
  };
}
