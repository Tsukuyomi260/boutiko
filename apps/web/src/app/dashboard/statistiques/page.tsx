import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarChart3, CalendarCheck, Eye, Percent, ShoppingBag, TrendingUp, Users, Wallet } from "lucide-react";
import { LineChart } from "@/components/charts/line-chart";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Flag } from "@/components/storefront/flag";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney, formatMoneyShort, formatNumber } from "@/lib/format";
import { failureLabel } from "@/lib/payment-failures";
import { findNetwork } from "@/lib/payment-networks";
import { getStats, PERIODS, type StoreStats } from "@/lib/stats";
import { getMyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Statistiques" };

const trend = (now: number, before: number) => (before > 0 ? (now - before) / before : undefined);
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

export default function StatsPage(props: PageProps<"/dashboard/statistiques">) {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-6 lg:px-8 lg:py-8">
      <Suspense fallback={<StatsSkeleton />}>
        <Stats {...props} />
      </Suspense>
    </div>
  );
}

async function Stats({ searchParams }: PageProps<"/dashboard/statistiques">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const period = PERIODS.find((p) => p.key === sp.periode) ?? PERIODS[1];
  const s = await getStats(store, period.days);
  const cur = store.currency;
  const tz = timeZoneFor(store.country);
  const avg = s.sales > 0 ? Math.round(s.revenue / s.sales) : 0;
  const avgPrev = s.salesPrev > 0 ? Math.round(s.revenuePrev / s.salesPrev) : 0;
  const viewsTotal = s.views.store + s.views.product + s.views.checkout;
  const successRate = pct(s.sales, s.launched);
  // Aujourd'hui et hier (la série se termine toujours aujourd'hui).
  const today = s.daily.at(-1) ?? { views: 0, sales: 0, revenue: 0 };
  const yesterday = s.daily.at(-2);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 text-[22px] font-bold tracking-[-0.02em]">
          Statistiques
          <LiveRefresh />
        </h1>
        <nav aria-label="Période" className="flex gap-1 rounded-field bg-subtle p-1">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={p.key === "30j" ? "/dashboard/statistiques" : `/dashboard/statistiques?periode=${p.key}`}
              aria-current={p.key === period.key ? "page" : undefined}
              className={cn(
                "pressable flex h-9 items-center rounded-[8px] px-3 text-[13px] font-semibold",
                p.key === period.key ? "bg-white text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Chiffres clés */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Visites aujourd'hui"
          value={formatNumber(today.views)}
          icon={<Users />}
          action={yesterday ? <span className="text-xs text-ink-muted">hier {formatNumber(yesterday.views)}</span> : undefined}
        />
        <StatCard
          label="Ventes aujourd'hui"
          value={formatNumber(today.sales)}
          icon={<CalendarCheck />}
          action={
            today.revenue > 0 ? (
              <span className="text-xs font-semibold text-brand-2">{formatMoneyShort(today.revenue, cur)}</span>
            ) : yesterday ? (
              <span className="text-xs text-ink-muted">hier {formatNumber(yesterday.sales)}</span>
            ) : undefined
          }
        />
        <StatCard label="Chiffre d'affaires" value={formatMoneyShort(s.revenue, cur)} trend={trend(s.revenue, s.revenuePrev)} icon={<Wallet />} />
        <StatCard label="Ventes" value={formatNumber(s.sales)} trend={trend(s.sales, s.salesPrev)} icon={<ShoppingBag />} />
        <StatCard label="Panier moyen" value={s.sales ? formatMoneyShort(avg, cur) : "—"} trend={avg ? trend(avg, avgPrev) : undefined} icon={<TrendingUp />} />
        <StatCard label={`Visites · ${period.label}`} value={formatNumber(viewsTotal)} trend={trend(viewsTotal, s.views.totalPrev)} icon={<Eye />} />
        <StatCard
          label="Conversion (page de paiement → vente)"
          value={pct(s.sales, s.views.checkout) != null ? `${pct(s.sales, s.views.checkout)} %` : "—"}
          icon={<Percent />}
        />
        <StatCard label="Paiements réussis" value={successRate != null ? `${successRate} %` : "—"} icon={<BarChart3 />} />
      </div>

      {/* Courbe */}
      <section aria-labelledby="curve-title" className="flex flex-col gap-4 rounded-card border border-line-strong p-4 lg:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="curve-title" className="text-[17px] font-bold">
            Chiffre d&apos;affaires
          </h2>
          <span className="text-[13px] text-ink-muted">
            {formatMoney(s.revenue, cur)} sur {period.label}
          </span>
        </div>
        <RevenueChart stats={s} days={period.days} tz={tz} currency={cur} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Funnel stats={s} />

        <Panel title="Produits" empty={s.products.length === 0} emptyText="Les ventes et visites par produit s'afficheront ici.">
          <ul className="flex flex-col divide-y divide-line">
            {s.products.slice(0, 8).map((p) => {
              const conv = pct(p.sales, p.views + p.checkoutViews);
              return (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span className="size-10 shrink-0 overflow-hidden rounded-[10px] bg-tint">
                    {p.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.coverUrl} alt="" className="size-full object-cover" loading="lazy" />
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/dashboard/produits/${p.id}`} className="truncate text-sm font-semibold hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-xs text-ink-muted">
                      {formatNumber(p.views)} vue{p.views > 1 ? "s" : ""} · {formatNumber(p.sales)} vente{p.sales > 1 ? "s" : ""}
                      {conv != null ? ` · ${conv} %` : ""}
                    </span>
                  </span>
                  <strong className="shrink-0 text-sm tabular-nums">{formatMoneyShort(p.revenue, cur)}</strong>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Moyens de paiement" empty={s.methods.length === 0} emptyText="Les opérateurs utilisés par vos clients s'afficheront ici.">
          <ul className="flex flex-col gap-3">
            {s.methods.map((m) => {
              const net = findNetwork(m.network);
              const rate = pct(m.succeeded, m.attempts) ?? 0;
              return (
                <li key={m.network} className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white">
                    {net ? <NetworkLogo network={net} size={22} /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-semibold">{net?.label ?? m.network}</span>
                      <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                        {m.succeeded}/{m.attempts} réussis
                      </span>
                    </span>
                    <Bar value={rate} tone={rate >= 70 ? "good" : rate >= 40 ? "mid" : "bad"} />
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Motifs d'échec" empty={s.failures.length === 0} emptyText="Aucun paiement échoué sur la période.">
          <ul className="flex flex-col gap-3">
            {s.failures.map((f) => {
              const max = s.failures[0]?.count || 1;
              return (
                <li key={f.code} className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{failureLabel(f.code)}</span>
                    <span className="text-xs text-ink-muted tabular-nums">{f.count}</span>
                  </span>
                  <Bar value={Math.round((f.count / max) * 100)} tone="bad" />
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Pays des acheteurs" empty={s.countries.length === 0} emptyText="Les pays de vos acheteurs s'afficheront ici.">
          <ul className="flex flex-col divide-y divide-line">
            {s.countries.map((c) => (
              <li key={c.country} className="flex items-center gap-3 py-2.5 text-sm">
                <Flag code={c.country} />
                <span className="flex-1 font-medium">{findCountry(c.country)?.name ?? c.country}</span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {c.sales} vente{c.sales > 1 ? "s" : ""}
                </span>
                <strong className="w-24 text-right tabular-nums">{formatMoneyShort(c.revenue, cur)}</strong>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {s.trackingSince ? (
        <p className="text-center text-xs text-ink-muted">
          Visites comptées depuis le{" "}
          {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${s.trackingSince}T12:00:00`))}
          , sans cookie ni donnée personnelle.
        </p>
      ) : null}
    </>
  );
}

function RevenueChart({ stats, days, tz, currency }: { stats: StoreStats; days: number; tz: string; currency: string }) {
  // Au-delà de 90 jours, une valeur par semaine pour une courbe lisible.
  const step = days > 90 ? 7 : 1;
  const points: { day: string; revenue: number; sales: number }[] = [];
  for (let i = 0; i < stats.daily.length; i += step) {
    const chunk = stats.daily.slice(i, i + step);
    points.push({ day: chunk[0].day, revenue: chunk.reduce((a, d) => a + d.revenue, 0), sales: chunk.reduce((a, d) => a + d.sales, 0) });
  }
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short" });
  const label = (d: string) => fmt.format(new Date(`${d}T12:00:00`)).replace(/ /g, " ");
  const long = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const longLabel = (d: string) => {
    const s = long.format(new Date(`${d}T12:00:00`));
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const details = points.map((p, i) => ({
    title: step === 7 ? `Semaine du ${label(p.day)}` : i === points.length - 1 ? "Aujourd'hui" : longLabel(p.day),
    lines: [`${formatMoneyShort(p.revenue, currency)} · ${p.sales} vente${p.sales > 1 ? "s" : ""}`],
  }));
  const ticks = 6;
  const xLabels = Array.from({ length: Math.min(ticks, points.length) }, (_, i) =>
    label(points[Math.round((i * (points.length - 1)) / Math.max(1, Math.min(ticks, points.length) - 1))].day),
  );
  const peakIndex = points.reduce((best, p, i) => (p.revenue > points[best].revenue ? i : best), 0);
  const peak = points[peakIndex];

  if (stats.revenue === 0) {
    return (
      <div className="flex h-[200px] flex-col items-center justify-center gap-1 rounded-[12px] bg-sidebar text-center">
        <span className="text-sm font-semibold">Pas encore de vente sur cette période</span>
        <span className="text-[13px] text-ink-muted">La courbe se dessinera dès la première vente.</span>
      </div>
    );
  }
  return (
    <LineChart
      ariaLabel={`Chiffre d'affaires ${step === 7 ? "par semaine" : "par jour"}`}
      series={[{ label: "Chiffre d'affaires", colorClass: "text-brand", values: points.map((p) => p.revenue) }]}
      xLabels={xLabels}
      details={details}
      highlight={
        peak && peak.revenue > 0
          ? {
              index: peakIndex,
              title: step === 7 ? `Semaine du ${label(peak.day)}` : label(peak.day),
              lines: [`${formatMoneyShort(peak.revenue, currency)} · ${peak.sales} vente${peak.sales > 1 ? "s" : ""}`],
            }
          : undefined
      }
    />
  );
}

/** Parcours d'achat : où les visiteurs s'arrêtent. */
function Funnel({ stats }: { stats: StoreStats }) {
  const steps = [
    { label: "Pages produit vues", value: stats.views.product },
    { label: "Pages de paiement ouvertes", value: stats.views.checkout },
    { label: "Paiements lancés", value: stats.launched },
    { label: "Ventes", value: stats.sales },
  ];
  const max = Math.max(...steps.map((s) => s.value), 1);
  return (
    <Panel title="Parcours d'achat" empty={steps.every((s) => s.value === 0)} emptyText="Le parcours de vos visiteurs s'affichera dès les premières visites.">
      <ol className="flex flex-col gap-3">
        {steps.map((step, i) => {
          const prev = i > 0 ? steps[i - 1].value : null;
          const rate = prev != null ? pct(step.value, prev) : null;
          return (
            <li key={step.label} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{step.label}</span>
                <span className="flex items-baseline gap-2">
                  {rate != null ? <span className="text-xs text-ink-muted tabular-nums">{rate} %</span> : null}
                  <strong className="tabular-nums">{formatNumber(step.value)}</strong>
                </span>
              </span>
              <span className="h-7 overflow-hidden rounded-[8px] bg-subtle">
                <span
                  className="block h-full rounded-[8px] bg-brand transition-[width] duration-700"
                  style={{ width: `${Math.max((step.value / max) * 100, step.value > 0 ? 3 : 0)}%`, opacity: 1 - i * 0.18 }}
                />
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function Panel({ title, empty, emptyText, children }: { title: string; empty: boolean; emptyText: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-line-strong p-4 lg:p-5">
      <h2 className="text-[15px] font-bold">{title}</h2>
      {empty ? <p className="rounded-[12px] bg-sidebar px-4 py-6 text-center text-[13px] text-ink-muted">{emptyText}</p> : children}
    </section>
  );
}

function Bar({ value, tone }: { value: number; tone: "good" | "mid" | "bad" }) {
  return (
    <span className="h-2 overflow-hidden rounded-full bg-subtle">
      <span
        className={cn("block h-full rounded-full", tone === "good" ? "bg-accent" : tone === "mid" ? "bg-[#f5b544]" : "bg-danger")}
        style={{ width: `${Math.max(value, value > 0 ? 4 : 0)}%` }}
      />
    </span>
  );
}

function StatsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="h-9 w-64 rounded-field bg-subtle" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-[74px] rounded-card bg-subtle" />
        ))}
      </div>
      <div className="h-[300px] rounded-card bg-subtle" />
    </div>
  );
}
