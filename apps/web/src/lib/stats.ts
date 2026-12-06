import "server-only";
import { timeZoneFor } from "@/lib/dashboard";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const PERIODS = [
  { key: "7j", label: "7 jours", days: 7 },
  { key: "30j", label: "30 jours", days: 30 },
  { key: "90j", label: "90 jours", days: 90 },
  { key: "12m", label: "12 mois", days: 365 },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

export type StoreStats = {
  from: string;
  to: string;
  revenue: number;
  revenuePrev: number;
  sales: number;
  salesPrev: number;
  launched: number;
  launchedPrev: number;
  views: { store: number; product: number; checkout: number; totalPrev: number };
  trackingSince: string | null;
  daily: { day: string; revenue: number; sales: number; views: number }[];
  products: { id: string; name: string; coverUrl: string | null; revenue: number; sales: number; views: number; checkoutViews: number }[];
  methods: { network: string; attempts: number; succeeded: number }[];
  failures: { code: string; count: number }[];
  countries: { country: string; sales: number; revenue: number }[];
};

type Raw = {
  from: string;
  to: string;
  revenue: number;
  revenue_prev: number;
  sales: number;
  sales_prev: number;
  launched: number;
  launched_prev: number;
  views: { store: number; product: number; checkout: number; total_prev: number };
  tracking_since: string | null;
  daily: { day: string; revenue: number; sales: number; views: number }[] | null;
  products: { id: string; name: string; cover_url: string | null; revenue: number; sales: number; views: number; checkout_views: number }[];
  methods: { network: string; attempts: number; succeeded: number }[];
  failures: { code: string; count: number }[];
  countries: { country: string; sales: number; revenue: number }[];
};

const n = (v: unknown) => Number(v ?? 0);

/** Toutes les statistiques d'une période, en une requête (fonction SQL store_stats, RLS du vendeur). */
export async function getStats(store: MyStore, days: number): Promise<StoreStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("store_stats", { p_store: store.id, p_days: days, p_tz: timeZoneFor(store.country) });
  if (error || !data) throw new Error(`Statistiques indisponibles : ${error?.message ?? "réponse vide"}`);
  const r = data as Raw;
  return {
    from: r.from,
    to: r.to,
    revenue: n(r.revenue),
    revenuePrev: n(r.revenue_prev),
    sales: n(r.sales),
    salesPrev: n(r.sales_prev),
    launched: n(r.launched),
    launchedPrev: n(r.launched_prev),
    views: { store: n(r.views?.store), product: n(r.views?.product), checkout: n(r.views?.checkout), totalPrev: n(r.views?.total_prev) },
    trackingSince: r.tracking_since,
    daily: (r.daily ?? []).map((d) => ({ day: d.day, revenue: n(d.revenue), sales: n(d.sales), views: n(d.views) })),
    products: (r.products ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      coverUrl: p.cover_url,
      revenue: n(p.revenue),
      sales: n(p.sales),
      views: n(p.views),
      checkoutViews: n(p.checkout_views),
    })),
    methods: (r.methods ?? []).map((m) => ({ network: m.network, attempts: n(m.attempts), succeeded: n(m.succeeded) })),
    failures: (r.failures ?? []).map((f) => ({ code: f.code, count: n(f.count) })),
    countries: (r.countries ?? []).map((c) => ({ country: c.country, sales: n(c.sales), revenue: n(c.revenue) })),
  };
}
