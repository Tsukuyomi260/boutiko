import "server-only";
import { displayOrderStatus, type OrderStatus } from "@/components/ui/badge";
import { formatMoneyShort } from "@/lib/format";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/*
 * Chiffres réels du tableau de bord, calculés à partir des commandes payées.
 * Les jours sont comptés dans le fuseau du pays de la boutique.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Pays en UTC+0 ; les autres pays proposés sont en UTC+1. */
const UTC0 = new Set(["CI", "SN", "ML", "BF", "TG", "GN", "GW"]);
export const timeZoneFor = (country: string | null) => (country && UTC0.has(country) ? "Africa/Abidjan" : "Africa/Lagos");

export type RecentOrder = {
  id: string;
  number: number;
  customer: string;
  initials: string;
  product: string;
  method: string;
  amount: number;
  status: OrderStatus;
  when: string;
};

export type DashboardData = {
  currency: string;
  /** Depuis l'ouverture de la boutique. */
  revenueTotal: number;
  salesTotal: number;
  revenueToday: number;
  salesToday: number;
  revenue30: number;
  revenueTrend: number | null;
  revenueDelta: number;
  sales30: number;
  salesTrend: number | null;
  available: number;
  week: { day: string; value: number; label: string }[];
  week7Total: number;
  week7Count: number;
  week7Trend: number | null;
  series30: number[];
  /** Détail de chaque jour de la courbe (date, montant, ventes), pour l'explorer au doigt. */
  details30: { title: string; lines: string[] }[];
  xLabels: string[];
  peak: { index: number; title: string; lines: string[] } | null;
  recentOrders: RecentOrder[];
  topProduct: { id: string; name: string; coverUrl: string | null; sales: number } | null;
  publishedCount: number;
  /** Dernier produit mis en ligne : lien à partager depuis l'accueil. */
  latestPublished: { slug: string; name: string } | null;
  totalOrders: number;
};

const trend = (now: number, before: number) => (before > 0 ? (now - before) / before : null);

const OPERATORS: Record<string, string> = {
  mtn: "MTN MoMo",
  moov: "Moov Money",
  orange: "Orange Money",
  wave: "Wave",
  free: "Free Money",
  airtel: "Airtel Money",
  visa: "Carte",
  mastercard: "Carte",
};

function methodLabel(p: { method: string | null; operator: string | null } | undefined): string {
  if (!p) return "—";
  if (p.operator && OPERATORS[p.operator.toLowerCase()]) return OPERATORS[p.operator.toLowerCase()];
  return p.method === "card" ? "Carte" : p.method === "mobile_money" ? "Mobile Money" : "—";
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
}

/** « Koffi Agbo » → « Koffi A. » : on n'affiche pas le nom complet des clients. */
function shortName(full: string | null, email: string): string {
  if (!full?.trim()) return email.split("@")[0];
  const [first, second] = full.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
}

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
function timeAgo(iso: string, now: number): string {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "À l'instant";
  if (abs < 3600) return relative.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(diff / 3600), "hour");
  return relative.format(Math.round(diff / 86400), "day");
}

export async function getDashboardData(store: MyStore): Promise<DashboardData> {
  const supabase = await createClient();
  const now = Date.now();
  const since60 = new Date(now - 60 * DAY).toISOString();
  const since30 = new Date(now - 30 * DAY).toISOString();
  const tz = timeZoneFor(store.country);
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const weekday = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, weekday: "short" });
  const shortDate = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short" });
  const longDate = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, weekday: "short", day: "numeric", month: "short" });

  const [paidRes, recentRes, balanceRes, itemsRes, publishedRes, totalRes, summaryRes] = await Promise.all([
    supabase
      .from("orders")
      .select("total_amount, paid_at")
      .eq("store_id", store.id)
      .eq("status", "paid")
      .gte("paid_at", since60),
    supabase
      .from("orders")
      .select("id, number, status, total_amount, created_at, customers(full_name, email), order_items(product_name), payments(method, operator, created_at)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("store_balances").select("available_amount").eq("store_id", store.id).eq("currency", store.currency).maybeSingle(),
    supabase
      .from("order_items")
      .select("product_id, quantity, orders!inner(store_id, status, paid_at)")
      .eq("orders.store_id", store.id)
      .eq("orders.status", "paid")
      .gte("orders.paid_at", since30),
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

  const paid = (paidRes.data ?? []) as { total_amount: number; paid_at: string }[];

  // 30 derniers jours vs les 30 d'avant.
  let revenue30 = 0;
  let revenuePrev = 0;
  let sales30 = 0;
  let salesPrev = 0;
  const byDay = new Map<string, { amount: number; count: number }>();
  for (const o of paid) {
    const t = new Date(o.paid_at).getTime();
    const amount = Number(o.total_amount);
    if (t >= now - 30 * DAY) {
      revenue30 += amount;
      sales30++;
    } else {
      revenuePrev += amount;
      salesPrev++;
    }
    const key = dayKey.format(new Date(t));
    const d = byDay.get(key) ?? { amount: 0, count: 0 };
    d.amount += amount;
    d.count++;
    byDay.set(key, d);
  }

  // Séries jour par jour (aujourd'hui en dernier).
  const days = (n: number, offset = 0) =>
    Array.from({ length: n }, (_, i) => {
      const date = new Date(now - (n - 1 - i + offset) * DAY);
      return { date, ...(byDay.get(dayKey.format(date)) ?? { amount: 0, count: 0 }) };
    });

  const last7 = days(7);
  const prev7 = days(7, 7);
  const last30 = days(30);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(".", "");

  const week = last7.map((d) => ({
    day: cap(weekday.format(d.date)),
    value: d.amount,
    label: `${formatMoneyShort(d.amount, store.currency)}, ${d.count} vente${d.count > 1 ? "s" : ""}`,
  }));
  const week7Total = last7.reduce((s, d) => s + d.amount, 0);
  const week7Count = last7.reduce((s, d) => s + d.count, 0);
  const prev7Total = prev7.reduce((s, d) => s + d.amount, 0);

  const peakIndex = last30.reduce((best, d, i, arr) => (d.amount > arr[best].amount ? i : best), 0);
  const peakDay = last30[peakIndex];
  const peak =
    peakDay.amount > 0
      ? {
          index: peakIndex,
          title: shortDate.format(peakDay.date),
          lines: [`${formatMoneyShort(peakDay.amount, store.currency)} · ${peakDay.count} vente${peakDay.count > 1 ? "s" : ""}`],
        }
      : null;

  // Produit le plus vendu sur 30 jours.
  const counts = new Map<string, number>();
  for (const it of (itemsRes.data ?? []) as { product_id: string; quantity: number }[]) {
    counts.set(it.product_id, (counts.get(it.product_id) ?? 0) + Number(it.quantity));
  }
  let topProduct: DashboardData["topProduct"] = null;
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) {
    const { data } = await supabase.from("products").select("id, name, cover_url").eq("id", best[0]).maybeSingle();
    if (data) topProduct = { id: data.id, name: data.name, coverUrl: data.cover_url, sales: best[1] };
  }

  type RecentRow = {
    id: string;
    number: number;
    status: OrderStatus;
    total_amount: number;
    created_at: string;
    customers: { full_name: string | null; email: string } | null;
    order_items: { product_name: string }[];
    payments: { method: string | null; operator: string | null; created_at: string }[];
  };
  const recentOrders: RecentOrder[] = ((recentRes.data ?? []) as unknown as RecentRow[]).map((o) => {
    const customer = shortName(o.customers?.full_name ?? null, o.customers?.email ?? "client");
    const lastPayment = [...(o.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const items = o.order_items ?? [];
    return {
      id: o.id,
      number: Number(o.number),
      customer,
      initials: initialsOf(customer),
      product: items.length > 1 ? `${items[0].product_name} +${items.length - 1}` : (items[0]?.product_name ?? "—"),
      method: methodLabel(lastPayment),
      amount: Number(o.total_amount),
      status: displayOrderStatus(o.status as Exclude<OrderStatus, "abandoned">, o.created_at, now),
      when: timeAgo(o.created_at, now),
    };
  });

  return {
    currency: store.currency,
    revenueTotal: Number(summary.revenue_total ?? 0),
    salesTotal: Number(summary.sales_total ?? 0),
    revenueToday: Number(summary.revenue_today ?? 0),
    salesToday: Number(summary.sales_today ?? 0),
    revenue30,
    revenueTrend: trend(revenue30, revenuePrev),
    revenueDelta: revenue30 - revenuePrev,
    sales30,
    salesTrend: trend(sales30, salesPrev),
    available: Number(balanceRes.data?.available_amount ?? 0),
    week,
    week7Total,
    week7Count,
    week7Trend: trend(week7Total, prev7Total),
    series30: last30.map((d) => d.amount),
    details30: last30.map((d, i) => ({
      title: i === last30.length - 1 ? "Aujourd'hui" : cap(longDate.format(d.date)),
      lines: [`${formatMoneyShort(d.amount, store.currency)} · ${d.count} vente${d.count > 1 ? "s" : ""}`],
    })),
    xLabels: [29, 23, 17, 11, 5, 0].map((ago) => shortDate.format(new Date(now - ago * DAY))),
    peak,
    recentOrders,
    topProduct,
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
