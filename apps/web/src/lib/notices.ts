import "server-only";
import { cache } from "react";
import { failureLabel } from "@/lib/payment-failures";
import type { PayoutStatus } from "@/lib/payouts";
import { getMyStore, type MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/**
 * Date du dernier événement affiché dans Notifications (vente, paiement échoué, retrait, avis).
 * Sert au point vert de la cloche. Null s'il ne s'est encore rien passé.
 */
export const getLatestNoticeAt = cache(async (): Promise<string | null> => {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const [sale, failure, payout, review] = await Promise.all([
    supabase.from("orders").select("paid_at").eq("store_id", store.id).eq("status", "paid").order("paid_at", { ascending: false }).limit(1),
    supabase.from("payments").select("created_at").eq("store_id", store.id).eq("status", "failed").order("created_at", { ascending: false }).limit(1),
    supabase.from("payouts").select("updated_at").eq("store_id", store.id).order("updated_at", { ascending: false }).limit(1),
    supabase.from("product_reviews").select("created_at").eq("store_id", store.id).order("created_at", { ascending: false }).limit(1),
  ]);
  const dates = [sale.data?.[0]?.paid_at, failure.data?.[0]?.created_at, payout.data?.[0]?.updated_at, review.data?.[0]?.created_at].filter((d): d is string => Boolean(d));
  return dates.length ? dates.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b)) : null;
});

export type Notice = {
  id: string;
  at: string;
  title: string;
  detail: string;
  href: string;
} & ({ kind: "sale" | "failed" | "payout"; amount: number; currency: string } | { kind: "review"; rating: number });

/** Les notifications remontent à 30 jours. */
export const NOTICE_DAYS = 30;
const MAX_PER_KIND = 40;

const PAYOUT_NOTICE: Record<PayoutStatus, { title: string; detail: string }> = {
  requested: { title: "Retrait demandé", detail: "Boutiko vérifie votre demande." },
  approved: { title: "Retrait validé", detail: "L'argent part bientôt." },
  processing: { title: "Retrait en cours d'envoi", detail: "L'argent est en route vers votre compte." },
  paid: { title: "Retrait envoyé", detail: "L'argent a été envoyé sur votre compte." },
  rejected: { title: "Retrait refusé", detail: "Le montant est revenu sur votre solde." },
  canceled: { title: "Retrait annulé", detail: "Le montant est revenu sur votre solde." },
};

type Customer = { full_name: string | null; email: string } | null;
const nameOf = (c: Customer) => c?.full_name ?? c?.email ?? "Client";

/** Ventes, paiements échoués, retraits et avis, du plus récent au plus ancien. */
export async function listNotices(store: MyStore): Promise<Notice[]> {
  const supabase = await createClient();
  const since = new Date(Date.now() - NOTICE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const [sales, failures, payouts, reviews] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, total_amount, currency, paid_at, customers(full_name, email), order_items(product_name)")
      .eq("store_id", store.id)
      .eq("status", "paid")
      .gte("paid_at", since)
      .order("paid_at", { ascending: false })
      .limit(MAX_PER_KIND),
    supabase
      .from("payments")
      .select("id, failure_code, amount, currency, created_at, orders!inner(number, customers(full_name, email))")
      .eq("store_id", store.id)
      .eq("status", "failed")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(MAX_PER_KIND),
    supabase
      .from("payouts")
      .select("id, amount, currency, status, updated_at")
      .eq("store_id", store.id)
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .limit(MAX_PER_KIND),
    supabase
      .from("product_reviews")
      .select("id, rating, author_name, created_at, products(name)")
      .eq("store_id", store.id)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(MAX_PER_KIND),
  ]);
  // Une lecture ratée ne doit pas s'afficher comme « rien de neuf » : la page propose de réessayer.
  const error = sales.error ?? failures.error ?? payouts.error ?? reviews.error;
  if (error) throw new Error(`Lecture des notifications impossible : ${error.message}`);

  const lists: Notice[][] = [
    (sales.data ?? []).map((o) => {
      const amount = Number(o.total_amount);
      const [item] = o.order_items as unknown as { product_name: string }[];
      return {
        id: `vente-${o.id}`,
        at: o.paid_at as string,
        kind: "sale",
        title: amount > 0 ? "Nouvelle vente" : "Commande gratuite",
        detail: `${nameOf(o.customers as unknown as Customer)} · ${item?.product_name ?? "Produit"}`,
        amount,
        currency: o.currency,
        href: `/dashboard/commandes/${o.number}`,
      };
    }),
    (failures.data ?? []).map((p) => {
      const order = p.orders as unknown as { number: number; customers: Customer };
      return {
        id: `echec-${p.id}`,
        at: p.created_at,
        kind: "failed",
        title: "Paiement échoué",
        detail: `${nameOf(order.customers)} · ${failureLabel(p.failure_code) ?? "Motif inconnu"}`,
        amount: Number(p.amount),
        currency: p.currency,
        href: `/dashboard/commandes/${order.number}`,
      };
    }),
    (payouts.data ?? []).map((p) => ({
      id: `retrait-${p.id}-${p.status}`,
      at: p.updated_at,
      kind: "payout",
      ...PAYOUT_NOTICE[p.status as PayoutStatus],
      amount: Number(p.amount),
      currency: p.currency,
      href: "/dashboard/retraits",
    })),
    (reviews.data ?? []).map((r) => ({
      id: `avis-${r.id}`,
      at: r.created_at,
      kind: "review",
      title: "Nouvel avis",
      detail: `${r.author_name} · ${(r.products as unknown as { name: string }).name}`,
      rating: r.rating,
      href: "/dashboard/avis",
    })),
  ];

  // Une liste pleine s'arrête plus tôt que les autres. On coupe tout à la même date :
  // sinon, on croirait qu'il n'y a pas eu de vente avant.
  const time = (n: Notice) => Date.parse(n.at);
  const oldest = Math.max(0, ...lists.filter((l) => l.length === MAX_PER_KIND).map((l) => time(l[l.length - 1])));
  return lists
    .flat()
    .filter((n) => time(n) >= oldest)
    .sort((a, b) => time(b) - time(a));
}
