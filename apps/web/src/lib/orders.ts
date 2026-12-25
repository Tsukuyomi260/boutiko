import "server-only";
import type { OrderStatus } from "@/components/ui/badge";
import type { ProductType } from "@/lib/products";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/*
 * Commandes du vendeur (lecture soumise à la RLS : seules celles de sa boutique).
 */

export const ORDERS_PER_PAGE = 30;

export type StatusFilter = "toutes" | "payees" | "en-attente" | "echouees" | "remboursees";

export const STATUS_FILTERS: { key: StatusFilter; label: string; statuses: string[] | null }[] = [
  { key: "toutes", label: "Toutes", statuses: null },
  { key: "payees", label: "Payées", statuses: ["paid"] },
  { key: "en-attente", label: "En attente", statuses: ["pending"] },
  { key: "echouees", label: "Échouées", statuses: ["failed", "canceled"] },
  { key: "remboursees", label: "Remboursées", statuses: ["refunded"] },
];

export type OrderListItem = {
  id: string;
  number: number;
  status: Exclude<OrderStatus, "abandoned">;
  createdAt: string;
  paidAt: string | null;
  total: number;
  currency: string;
  customerName: string | null;
  customerEmail: string;
  product: string;
  network: string | null;
  country: string | null;
  failureCode: string | null;
};

type Row = {
  id: string;
  number: number;
  status: OrderListItem["status"];
  created_at: string;
  paid_at: string | null;
  total_amount: number;
  currency: string;
  country: string | null;
  customers: { full_name: string | null; email: string; country: string | null } | null;
  order_items: { product_name: string }[];
  payments: { network: string | null; failure_code: string | null; created_at: string }[];
};

const LIST_FIELDS =
  "id, number, status, created_at, paid_at, total_amount, currency, country, customers!inner(full_name, email, country), order_items(product_name), payments(network, failure_code, created_at)";

function toItem(o: Row): OrderListItem {
  const last = [...(o.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const items = o.order_items ?? [];
  return {
    id: o.id,
    number: Number(o.number),
    status: o.status,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    total: Number(o.total_amount),
    currency: o.currency,
    customerName: o.customers?.full_name ?? null,
    customerEmail: o.customers?.email ?? "",
    product: items.length > 1 ? `${items[0].product_name} +${items.length - 1}` : (items[0]?.product_name ?? "—"),
    network: last?.network ?? null,
    country: o.country ?? o.customers?.country ?? null,
    failureCode: last?.failure_code ?? null,
  };
}

/** « 1042 » ou « #1042 » → recherche par numéro ; sinon nom ou e-mail du client. */
function cleanQuery(q: string) {
  return q.trim().replace(/[%,()*\\]/g, " ").slice(0, 80);
}

export async function listOrders(store: MyStore, opts: { filter: StatusFilter; q: string; page: number }) {
  const supabase = await createClient();
  const statuses = STATUS_FILTERS.find((f) => f.key === opts.filter)?.statuses ?? null;
  const from = (opts.page - 1) * ORDERS_PER_PAGE;

  let query = supabase
    .from("orders")
    .select(LIST_FIELDS, { count: "exact" })
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .range(from, from + ORDERS_PER_PAGE - 1);
  if (statuses) query = query.in("status", statuses);

  const q = cleanQuery(opts.q);
  const asNumber = q.replace(/^#/, "");
  if (/^\d{1,12}$/.test(asNumber)) query = query.eq("number", Number(asNumber));
  else if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`, { referencedTable: "customers" });

  const { data, count, error } = await query;
  if (error) throw new Error(`Lecture des commandes impossible : ${error.message}`);
  return { items: ((data ?? []) as unknown as Row[]).map(toItem), total: count ?? 0 };
}

/** Nombre de commandes par onglet. */
export async function countByFilter(store: MyStore): Promise<Record<StatusFilter, number>> {
  const supabase = await createClient();
  const results = await Promise.all(
    STATUS_FILTERS.map(async (f) => {
      let q = supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id);
      if (f.statuses) q = q.in("status", f.statuses);
      const { count } = await q;
      return [f.key, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(results) as Record<StatusFilter, number>;
}

export type OrderDetail = {
  id: string;
  number: number;
  status: OrderListItem["status"];
  createdAt: string;
  paidAt: string | null;
  currency: string;
  subtotal: number;
  discount: number;
  total: number;
  fee: number | null;
  net: number | null;
  country: string | null;
  customer: { name: string | null; email: string; phone: string | null; country: string | null };
  items: { productId: string; name: string; unit: number; quantity: number; coverUrl: string | null; type: ProductType | null }[];
  payments: {
    id: string;
    status: "pending" | "succeeded" | "failed" | "canceled" | "refunded";
    network: string | null;
    method: string | null;
    amount: number;
    failureCode: string | null;
    failureReason: string | null;
    reference: string | null;
    /** Prestataire qui a traité le paiement (« Money Fusion », « SasPay »). */
    provider: string;
    createdAt: string;
  }[];
};

const PROVIDER_NAMES: Record<string, string> = { moneyfusion: "Money Fusion", saspay: "SasPay" };

export async function getOrder(store: MyStore, number: number): Promise<OrderDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, number, status, created_at, paid_at, currency, subtotal_amount, discount_amount, total_amount, fee_amount, net_amount, country, customers(full_name, email, phone, country), order_items(product_id, product_name, unit_amount, quantity, products(cover_url, type)), payments(id, status, network, method, amount, failure_code, failure_reason, provider, provider_reference, created_at)",
    )
    .eq("store_id", store.id)
    .eq("number", number)
    .maybeSingle();
  if (!data) return null;
  const o = data as unknown as {
    id: string;
    number: number;
    status: OrderDetail["status"];
    created_at: string;
    paid_at: string | null;
    currency: string;
    subtotal_amount: number;
    discount_amount: number;
    total_amount: number;
    fee_amount: number | null;
    net_amount: number | null;
    country: string | null;
    customers: { full_name: string | null; email: string; phone: string | null; country: string | null } | null;
    order_items: { product_id: string; product_name: string; unit_amount: number; quantity: number; products: { cover_url: string | null; type: ProductType } | null }[];
    payments: {
      id: string;
      status: OrderDetail["payments"][number]["status"];
      network: string | null;
      method: string | null;
      amount: number;
      failure_code: string | null;
      failure_reason: string | null;
      provider: string;
      provider_reference: string | null;
      created_at: string;
    }[];
  };
  return {
    id: o.id,
    number: Number(o.number),
    status: o.status,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    currency: o.currency,
    subtotal: Number(o.subtotal_amount),
    discount: Number(o.discount_amount),
    total: Number(o.total_amount),
    fee: o.fee_amount == null ? null : Number(o.fee_amount),
    net: o.net_amount == null ? null : Number(o.net_amount),
    country: o.country,
    customer: {
      name: o.customers?.full_name ?? null,
      email: o.customers?.email ?? "",
      phone: o.customers?.phone ?? null,
      country: o.customers?.country ?? null,
    },
    items: (o.order_items ?? []).map((i) => ({
      productId: i.product_id,
      name: i.product_name,
      unit: Number(i.unit_amount),
      quantity: i.quantity,
      coverUrl: i.products?.cover_url ?? null,
      type: i.products?.type ?? null,
    })),
    payments: [...(o.payments ?? [])]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((p) => ({
        id: p.id,
        status: p.status,
        network: p.network,
        method: p.method,
        amount: Number(p.amount),
        failureCode: p.failure_code,
        failureReason: p.failure_reason,
        reference: p.provider_reference,
        provider: PROVIDER_NAMES[p.provider] ?? p.provider,
        createdAt: p.created_at,
      })),
  };
}
