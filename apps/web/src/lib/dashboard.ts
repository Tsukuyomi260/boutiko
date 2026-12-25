import "server-only";
import type { DayValue } from "@/components/charts/week-bars";
import { displayOrderStatus, type OrderStatus } from "@/components/ui/badge";
import { findCountry } from "@/lib/countries";
import { timeZoneFor } from "@/lib/dates";
import { formatMoneyShort, plural } from "@/lib/format";
import { findNetwork, type PayNetwork } from "@/lib/payment-networks";
import { initials } from "@/lib/slug";
import { chartSeries, dayFormat, trend, type Series, type StoreStats } from "@/lib/stats";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/*
 * Chiffres réels de la vue d'ensemble, calculés à partir des commandes payées.
 * Les jours sont comptés dans le fuseau du pays de la boutique.
 */

const DAY = 24 * 60 * 60 * 1000;

export type RecentOrder = {
  id: string;
  number: number;
  customer: string;
  initials: string;
  product: string;
  network: PayNetwork | null;
  country: { code: string; name: string } | null;
  amount: number;
  status: OrderStatus;
  when: string;
};

/** Une période de la courbe des revenus, prête à afficher. */
export type RevenueRange = {
  key: "7" | "30";
  label: string;
  total: number;
  trend: number | null;
} & Series;

export type DashboardData = {
  currency: string;
  available: number;
  pending: number;
  /** Depuis l'ouverture de la boutique. */
  revenueTotal: number;
  salesTotal: number;
  today: { revenue: number; sales: number; views: number };
  sales30: number;
  salesTrend: number | null;
  dailySales30: number[];
  /** Du plus long au plus court. Null si les statistiques n'ont pas répondu. */
  ranges: RevenueRange[] | null;
  week: { days: DayValue[]; total: number; trend: number | null };
  methods: { network: PayNetwork; sales: number }[];
  recentOrders: RecentOrder[];
  topProduct: { id: string; name: string; coverUrl: string | null; sales: number } | null;
  publishedCount: number;
  /** Dernier produit mis en ligne : lien à partager depuis l'accueil. */
  latestPublished: { slug: string; name: string } | null;
  totalOrders: number;
};

const dayLetter = dayFormat({ weekday: "narrow" });

/** « Koffi Agbo » → « Koffi A. » : on n'affiche pas le nom complet des clients. */
function shortName(full: string | null, email: string): string {
  if (!full?.trim()) return email.split("@")[0];
  const [first, second] = full.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
}

/** Heure d'arrivée au plus court : « 4 min », « 11:20 », « Hier », « 12 déc. ». */
function arrivedAt(iso: string, now: number, timeZone: string): string {
  const at = new Date(iso);
  const minutes = Math.floor((now - at.getTime()) / 60_000);
  if (minutes < 1) return "À l'instant";
  if (minutes < 60) return `${minutes} min`;
  const day = (d: Date | number) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  if (day(at) === day(now)) return new Intl.DateTimeFormat("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit" }).format(at);
  if (day(at) === day(now - DAY)) return "Hier";
  return new Intl.DateTimeFormat("fr-FR", { timeZone, day: "numeric", month: "short" }).format(at);
}

/** Courbes, barres et tendances, tirées des 30 derniers jours. */
function series(stats: StoreStats, currency: string) {
  const { daily } = stats;
  const revenue = (days: typeof daily) => days.reduce((total, d) => total + d.revenue, 0);
  const describe = (d: { revenue: number; sales: number }) => `${formatMoneyShort(d.revenue, currency)}, ${plural(d.sales, "vente")}`;
  const week = daily.slice(-7);
  const total = revenue(week);
  const weekTrend = trend(total, revenue(daily.slice(-14, -7)));
  const curve = (days: typeof daily) => chartSeries(days, (d) => d.revenue, describe);

  const ranges: RevenueRange[] = [
    { key: "30", label: "30 jours", total: stats.revenue, trend: trend(stats.revenue, stats.revenuePrev), ...curve(daily) },
    { key: "7", label: "7 jours", total, trend: weekTrend, ...curve(week) },
  ];
  return {
    ranges,
    week: { days: week.map((d) => ({ day: dayLetter(d.day).toUpperCase(), value: d.revenue, label: describe(d) })), total, trend: weekTrend },
    dailySales30: daily.map((d) => d.sales),
  };
}

/** Ventes par opérateur, tous pays confondus (« MTN MoMo » au Bénin et en Côte d'Ivoire = une ligne). */
function salesByMethod(stats: StoreStats): DashboardData["methods"] {
  const byBrand = new Map<string, { network: PayNetwork; sales: number }>();
  for (const m of stats.methods) {
    const network = findNetwork(m.network);
    if (!network || m.succeeded === 0) continue;
    const line = byBrand.get(network.brand) ?? { network, sales: 0 };
    line.sales += m.succeeded;
    byBrand.set(network.brand, line);
  }
  return [...byBrand.values()].sort((a, b) => b.sales - a.sales);
}

/** `stats` : les 30 derniers jours (getStats), ou null si la lecture a échoué. */
export async function getDashboardData(store: MyStore, stats: StoreStats | null): Promise<DashboardData> {
  const supabase = await createClient();
  const now = Date.now();

  const [recentRes, balanceRes, publishedRes, totalRes, summaryRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, status, total_amount, created_at, country, customers(full_name, email, country), order_items(product_name), payments(network, created_at)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("store_balances").select("available_amount, pending_amount").eq("store_id", store.id).eq("currency", store.currency).maybeSingle(),
    supabase
      .from("products")
      .select("slug, name", { count: "exact" })
      .eq("store_id", store.id)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("status", "paid"),
    supabase.rpc("store_sales_summary", { p_store: store.id }).maybeSingle(),
  ]);
  const summary = (summaryRes.data ?? {}) as { revenue_total?: number; sales_total?: number; revenue_today?: number; sales_today?: number };
  // La journée en cours, dans le fuseau de la boutique : le même chiffre que le dernier point de la courbe.
  const lastDay = stats?.daily.at(-1);
  const tz = timeZoneFor(store.country);

  type RecentRow = {
    id: string;
    number: number;
    status: OrderStatus;
    total_amount: number;
    created_at: string;
    country: string | null;
    customers: { full_name: string | null; email: string; country: string | null } | null;
    order_items: { product_name: string }[];
    payments: { network: string | null; created_at: string }[];
  };
  const recentOrders: RecentOrder[] = ((recentRes.data ?? []) as unknown as RecentRow[]).map((o) => {
    const customer = shortName(o.customers?.full_name ?? null, o.customers?.email ?? "client");
    const lastPayment = [...(o.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const items = o.order_items ?? [];
    const country = findCountry(o.country ?? o.customers?.country ?? null);
    return {
      id: o.id,
      number: Number(o.number),
      customer,
      initials: initials(customer),
      product: items.length > 1 ? `${items[0].product_name} +${items.length - 1}` : (items[0]?.product_name ?? "Produit"),
      network: findNetwork(lastPayment?.network),
      country: country ? { code: country.code, name: country.name } : null,
      amount: Number(o.total_amount),
      status: displayOrderStatus(o.status as Exclude<OrderStatus, "abandoned">, o.created_at, now),
      when: arrivedAt(o.created_at, now, tz),
    };
  });

  const s = stats && stats.daily.length >= 14 ? series(stats, store.currency) : null;
  const best = stats ? [...stats.products].sort((a, b) => b.sales - a.sales)[0] : undefined;

  return {
    currency: store.currency,
    available: Number(balanceRes.data?.available_amount ?? 0),
    pending: Number(balanceRes.data?.pending_amount ?? 0),
    revenueTotal: Number(summary.revenue_total ?? 0),
    salesTotal: Number(summary.sales_total ?? 0),
    today: {
      revenue: lastDay?.revenue ?? Number(summary.revenue_today ?? 0),
      sales: lastDay?.sales ?? Number(summary.sales_today ?? 0),
      views: lastDay?.views ?? 0,
    },
    sales30: stats?.sales ?? 0,
    salesTrend: stats ? trend(stats.sales, stats.salesPrev) : null,
    dailySales30: s?.dailySales30 ?? [],
    ranges: s?.ranges ?? null,
    week: s?.week ?? { days: [], total: 0, trend: null },
    methods: stats ? salesByMethod(stats) : [],
    recentOrders,
    topProduct: best && best.sales > 0 ? { id: best.id, name: best.name, coverUrl: best.coverUrl, sales: best.sales } : null,
    publishedCount: publishedRes.count ?? 0,
    latestPublished: (publishedRes.data?.[0] as { slug: string; name: string } | undefined) ?? null,
    totalOrders: totalRes.count ?? 0,
  };
}

/**
 * Pastille du menu : ventes payées arrivées depuis la dernière visite de la page Commandes
 * (au plus 7 jours en arrière si la page n'a jamais été ouverte).
 */
export async function getNewOrdersCount(storeId: string): Promise<number> {
  const supabase = await createClient();
  const { data: store } = await supabase.from("stores").select("orders_seen_at").eq("id", storeId).maybeSingle();
  const since = store?.orders_seen_at ?? new Date(Date.now() - 7 * DAY).toISOString();
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .eq("status", "paid")
    .gt("paid_at", since);
  return count ?? 0;
}
