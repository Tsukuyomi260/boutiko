import "server-only";
import type { PointDetail } from "@/components/charts/line-chart";
import { timeZoneFor } from "@/lib/dates";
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

/** Évolution par rapport à la période d'avant. Null s'il n'y a rien à comparer. */
export const trend = (now: number, before: number) => (before > 0 ? (now - before) / before : null);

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

type Totals = { revenue: number; sales: number; views: number };
type Day = Totals & { day: string };

/** Une courbe prête à afficher (LineChart). */
export type Series = {
  values: number[];
  details: PointDetail[];
  xTicks: { index: number; label: string }[];
  /** Le meilleur point, montré au repos. Null si tout est à zéro. */
  best: number | null;
};

/** Écrit un jour (« 2026-12-24 »). Midi UTC évite tout décalage de date. */
export function dayFormat(options: Intl.DateTimeFormatOptions) {
  const f = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options });
  return (day: string) => f.format(new Date(`${day}T12:00:00Z`));
}

const shortDay = dayFormat({ day: "numeric", month: "short" });
const longDay = dayFormat({ weekday: "short", day: "numeric", month: "short" });
const weekday = dayFormat({ weekday: "short" });
const month = dayFormat({ month: "short" });
const monthYear = dayFormat({ month: "short", year: "numeric" });

type Point = Totals & { from: string; to: string };

/** Semaines de 7 jours qui finissent aujourd'hui. Les jours en trop vont dans la plus ancienne. */
function byWeek(daily: Day[]): Point[] {
  const weeks: Point[] = [];
  for (let end = daily.length; end > 0; ) {
    const start = end < 14 ? 0 : end - 7;
    const days = daily.slice(start, end);
    const sum = (key: keyof Totals) => days.reduce((total, d) => total + d[key], 0);
    weeks.unshift({ from: days[0].day, to: days[days.length - 1].day, revenue: sum("revenue"), sales: sum("sales"), views: sum("views") });
    end = start;
  }
  return weeks;
}

/** Au-delà de 90 jours, un point par semaine pour que la courbe reste lisible. */
export const isWeekly = (daily: Day[]) => daily.length > 90;

/** `value` : la grandeur dessinée. `describe` : ce que dit la bulle pour un point. */
export function chartSeries(daily: Day[], value: (t: Totals) => number, describe: (t: Totals) => string): Series {
  const weekly = isWeekly(daily);
  const points: Point[] = weekly ? byWeek(daily) : daily.map((d) => ({ ...d, from: d.day, to: d.day }));
  const last = points.length - 1;

  const title = ({ from, to }: Point, i: number) => {
    if (weekly) return i === last ? "7 derniers jours" : `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : shortDay(from)} – ${shortDay(to)}`;
    return i === last ? "Aujourd'hui" : i === last - 1 ? "Hier" : longDay(from).replace(/^./, (c) => c.toUpperCase());
  };
  const tick = (i: number) => {
    const day = points[i].from;
    if (weekly) return i === 0 || i === last ? monthYear(day) : month(day);
    return last < 7 ? weekday(day) : shortDay(day);
  };

  const values = points.map(value);
  const best = values.indexOf(Math.max(...values));
  return {
    values,
    details: points.map((p, i) => ({ title: title(p, i), value: describe(p) })),
    xTicks: (last < 7 ? points.map((_, i) => i) : [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(r * last))).map((i) => ({ index: i, label: tick(i) })),
    best: values[best] > 0 ? best : null,
  };
}
