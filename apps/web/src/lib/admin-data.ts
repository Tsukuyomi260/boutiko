import "server-only";
import { cache } from "react";
import { storeDates, timeZoneFor } from "@/lib/dates";
import type { PayoutStatus } from "@/lib/payouts";
import type { ProductStatus, ProductType } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { toAccount, type Destination, type Payout } from "@/lib/wallet";

/*
 * Chiffres et listes de l'administration. La base vérifie elle-même, à chaque lecture,
 * que le compte est administrateur.
 */

/** Une liste ne contient jamais plus de lignes. */
export const ADMIN_MAX = 500;

/** Une lecture ratée ne doit jamais s'afficher comme une liste vide : la page propose de réessayer. */
async function read<T>(fn: string, params?: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, params);
  if (error) throw new Error(`Lecture « ${fn} » impossible : ${error.message}`);
  return data as T;
}

/** Heure du Bénin, la même que pour les ventes « d'aujourd'hui » de la base. */
export const adminDates = () => storeDates(timeZoneFor("BJ"));

/* ——— Vue d'ensemble ——— */

const OVERVIEW_KEYS = ["gmv", "gmv_today", "gmv_30", "sales", "sales_today", "commission", "commission_30", "provider_fees", "stores", "stores_active", "sellers_balance"] as const;
export type Overview = Record<(typeof OVERVIEW_KEYS)[number], number>;

export async function getOverview(): Promise<Overview> {
  const data = await read<Record<string, unknown>>("admin_overview");
  return Object.fromEntries(OVERVIEW_KEYS.map((k) => [k, Number(data[k] ?? 0)])) as Overview;
}

/** Au moins une boutique hors franc CFA : les totaux mélangent alors plusieurs devises. */
export async function hasOtherCurrencies(): Promise<boolean> {
  const supabase = await createClient();
  const { count } = await supabase.from("stores").select("id", { count: "exact", head: true }).not("currency", "in", "(XOF,XAF)");
  return Boolean(count);
}

/* ——— Retraits ——— */

/** Retraits qui attendent une action. */
export const OPEN_PAYOUTS: PayoutStatus[] = ["requested", "approved", "processing"];

export type AdminPayout = Payout & {
  storeId: string;
  storeName: string;
  storeSlug: string;
  ownerEmail: string | null;
  /** Numéro de la transaction chez Money Fusion, SasPay ou l'opérateur. */
  reference: string | null;
  /** Ce qu'il reste au vendeur, ce retrait déjà déduit. */
  available: number;
};

type PayoutRow = {
  id: string;
  store_id: string;
  store_name: string;
  store_slug: string;
  owner_email: string | null;
  amount: number;
  currency: string;
  status: PayoutStatus;
  destination: Destination;
  rejection_reason: string | null;
  provider_reference: string | null;
  created_at: string;
  paid_at: string | null;
  available: number;
};

/** Tous les retraits : ceux à traiter d'abord, puis du plus récent au plus ancien. */
export const listAdminPayouts = cache(async (): Promise<AdminPayout[]> => {
  const rows = await read<PayoutRow[]>("admin_payouts", { p_statuses: null, p_limit: ADMIN_MAX });
  return rows.map((r) => ({
    id: r.id,
    amount: Number(r.amount),
    currency: r.currency,
    status: r.status,
    account: toAccount(r.destination),
    rejectionReason: r.rejection_reason,
    createdAt: r.created_at,
    paidAt: r.paid_at,
    storeId: r.store_id,
    storeName: r.store_name,
    storeSlug: r.store_slug,
    ownerEmail: r.owner_email,
    reference: r.provider_reference,
    available: Number(r.available),
  }));
});

/** Ceux à traiter : d'abord les validés, dont l'argent est à envoyer, puis les demandes ; les plus anciens en tête. */
export const openPayouts = (all: AdminPayout[]): AdminPayout[] =>
  all.filter((p) => OPEN_PAYOUTS.includes(p.status)).sort((a, b) => Number(a.status === "requested") - Number(b.status === "requested") || a.createdAt.localeCompare(b.createdAt));

/** Pastille du menu. */
export async function countOpenPayouts(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("payouts").select("id", { count: "exact", head: true }).in("status", OPEN_PAYOUTS);
  return count ?? 0;
}

/* ——— Boutiques ——— */

export type StoreStatus = "active" | "suspended" | "closed";

export type AdminStore = {
  id: string;
  name: string;
  slug: string;
  status: StoreStatus;
  ownerEmail: string | null;
  createdAt: string;
  /** Produits en ligne. */
  products: number;
  sales: number;
  revenue: number;
  commission: number;
  /** Solde du vendeur, retraits en cours compris. */
  balance: number;
};

type StoreRow = Omit<AdminStore, "ownerEmail" | "createdAt"> & { owner_email: string | null; created_at: string };

/** Boutiques, de la plus récente à la plus ancienne. La recherche porte sur le nom, l'adresse et l'e-mail du vendeur. */
export async function listAdminStores(search = ""): Promise<AdminStore[]> {
  const rows = await read<StoreRow[]>("admin_stores", { p_search: search || null, p_limit: ADMIN_MAX });
  return rows.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    status: s.status,
    ownerEmail: s.owner_email,
    createdAt: s.created_at,
    products: Number(s.products),
    sales: Number(s.sales),
    revenue: Number(s.revenue),
    commission: Number(s.commission),
    balance: Number(s.balance),
  }));
}

export type StoreLook = { currency: string; logoUrl: string | null; accentColor: string };

/** Logo, couleur et devise de quelques boutiques. */
export async function getStoreLooks(ids: string[]): Promise<Map<string, StoreLook>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.from("stores").select("id, currency, logo_url, accent_color").in("id", ids);
  if (error) throw new Error(`Lecture des boutiques impossible : ${error.message}`);
  return new Map(data.map((s) => [s.id as string, { currency: s.currency, logoUrl: s.logo_url, accentColor: s.accent_color }]));
}

/* ——— Produits ——— */

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  status: ProductStatus;
  coverUrl: string | null;
  price: number;
  compareAt: number | null;
  currency: string;
  createdAt: string;
  /** Première mise en ligne ; null si le produit n'a jamais été en vente. */
  publishedAt: string | null;
  storeId: string;
  storeName: string;
  storeSlug: string;
  storeStatus: StoreStatus;
  sales: number;
};

type ProductRow = {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  status: ProductStatus;
  cover_url: string | null;
  price_amount: number;
  compare_at_amount: number | null;
  currency: string;
  created_at: string;
  published_at: string | null;
  store_id: string;
  store_name: string;
  store_slug: string;
  store_status: StoreStatus;
  sales: number;
};

type ProductQuery = { search?: string; status?: ProductStatus | null; storeId?: string | null; limit?: number };

/** Produits de toutes les boutiques, les derniers mis en ligne d'abord. */
export async function listAdminProducts({ search, status = null, storeId = null, limit = ADMIN_MAX }: ProductQuery): Promise<AdminProduct[]> {
  const rows = await read<ProductRow[]>("admin_products", { p_search: search || null, p_status: status, p_store: storeId, p_limit: limit });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    type: p.type,
    status: p.status,
    coverUrl: p.cover_url,
    price: Number(p.price_amount),
    compareAt: p.compare_at_amount == null ? null : Number(p.compare_at_amount),
    currency: p.currency,
    createdAt: p.created_at,
    publishedAt: p.published_at,
    storeId: p.store_id,
    storeName: p.store_name,
    storeSlug: p.store_slug,
    storeStatus: p.store_status,
    sales: Number(p.sales),
  }));
}
