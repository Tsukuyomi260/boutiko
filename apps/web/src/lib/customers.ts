import "server-only";
import { cache } from "react";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const CUSTOMERS_PER_PAGE = 30;

export type CustomerSort = "recent" | "depense" | "achats";
export const CUSTOMER_SORTS: { key: CustomerSort; label: string }[] = [
  { key: "recent", label: "Récents" },
  { key: "depense", label: "Plus dépensé" },
  { key: "achats", label: "Plus d'achats" },
];

export type CustomerRow = {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  createdAt: string;
  paidOrders: number;
  totalSpent: number;
  lastPaidAt: string | null;
  attempts: number;
};

type Raw = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  created_at: string;
  paid_orders: number;
  total_spent: number;
  last_paid_at: string | null;
  attempts: number;
  total_count: number;
};

/** Clients de la boutique (fonction SQL store_customers, RLS du vendeur). */
export async function listCustomers(
  store: MyStore,
  opts: { q: string; onlyBuyers: boolean; sort: CustomerSort; page: number; limit?: number },
): Promise<{ rows: CustomerRow[]; total: number }> {
  const supabase = await createClient();
  const limit = opts.limit ?? CUSTOMERS_PER_PAGE;
  const { data, error } = await supabase.rpc("store_customers", {
    p_store: store.id,
    p_search: opts.q.trim().slice(0, 80) || null,
    p_only_buyers: opts.onlyBuyers,
    p_sort: opts.sort,
    p_limit: limit,
    p_offset: (opts.page - 1) * limit,
  });
  if (error) throw new Error(`Lecture des clients impossible : ${error.message}`);
  const raw = (data ?? []) as Raw[];
  return {
    total: Number(raw[0]?.total_count ?? 0),
    rows: raw.map((r) => ({
      id: r.id,
      name: r.full_name,
      email: r.email,
      phone: r.phone,
      country: r.country,
      createdAt: r.created_at,
      paidOrders: Number(r.paid_orders),
      totalSpent: Number(r.total_spent),
      lastPaidAt: r.last_paid_at,
      attempts: Number(r.attempts),
    })),
  };
}

/** Nombre d'acheteurs, et de tous ceux qui ont essayé d'acheter. */
export const countCustomers = cache(async (store: MyStore) => {
  const count = async (onlyBuyers: boolean) => (await listCustomers(store, { q: "", onlyBuyers, sort: "recent", page: 1, limit: 1 })).total;
  const [acheteurs, tous] = await Promise.all([count(true), count(false)]);
  return { acheteurs, tous };
});
