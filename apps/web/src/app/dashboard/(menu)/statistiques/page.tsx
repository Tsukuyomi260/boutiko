import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarChart3, Package } from "lucide-react";
import { BarLine, BarList, EmptyLines } from "@/components/charts/bar-line";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Page, PageHeader } from "@/components/dashboard/page";
import { StatsChart, type StatsCurve } from "@/components/dashboard/stats-chart";
import { Flag } from "@/components/storefront/flag";
import { NetworkTile } from "@/components/storefront/network-logo";
import { Amount } from "@/components/ui/amount";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataRow, DataTable, rowLink, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { PillNav } from "@/components/ui/pill-nav";
import { StatCard, Trend } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { formatMoneyShort, formatNumber, formatPercent, plural } from "@/lib/format";
import { failureLabel, failureTip } from "@/lib/payment-failures";
import { findNetwork, networkCountry } from "@/lib/payment-networks";
import { chartSeries, dayFormat, getStats, isWeekly, PERIODS, trend, type StoreStats } from "@/lib/stats";
import { getMyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Statistiques" };

const PATH = "/dashboard/statistiques";
const fullDay = dayFormat({ day: "numeric", month: "long", year: "numeric" });

export default function StatsPage(props: PageProps<"/dashboard/statistiques">) {
  return (
    <Page>
      <PageHeader title="Statistiques" description="Ce qui se vend, et où vos visiteurs s'arrêtent." aside={<LiveRefresh />} />
      <Suspense fallback={<StatsSkeleton />}>
        <Stats {...props} />
      </Suspense>
    </Page>
  );
}

async function Stats({ searchParams }: PageProps<"/dashboard/statistiques">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const period = PERIODS.find((p) => p.key === sp.periode) ?? PERIODS[1];
  const s = await getStats(store, period.days);
  const cur = store.currency;

  if (!s.trackingSince && s.launched === 0 && s.sales === 0) {
    return (
      <EmptyState icon={BarChart3} title="Vos chiffres arrivent bientôt" action={<ButtonLink href="/dashboard/produits">Voir mes produits</ButtonLink>}>
        Dès la première visite de votre boutique, vous verrez ici vos visiteurs, vos ventes et ce qui bloque les paiements.
      </EmptyState>
    );
  }

  // Avant la première activité, il n'y a rien à lire : la courbe commence là (7 jours au moins).
  const opening = s.daily.findIndex((d) => d.views > 0 || d.sales > 0);
  const days = s.daily.slice(Math.max(0, Math.min(opening, s.daily.length - 7)));
  const curves: StatsCurve[] = [
    {
      key: "revenus",
      label: "Revenus",
      currency: cur,
      empty: "Pas de revenu sur cette période",
      ...chartSeries(days, (d) => d.revenue, (d) => `${formatMoneyShort(d.revenue, cur)}, ${plural(d.sales, "vente")}`),
    },
    {
      key: "ventes",
      label: "Ventes",
      empty: "Pas de vente sur cette période",
      ...chartSeries(days, (d) => d.sales, (d) => `${plural(d.sales, "vente")}, ${formatMoneyShort(d.revenue, cur)}`),
    },
    { key: "visites", label: "Visites", empty: "Pas de visite sur cette période", ...chartSeries(days, (d) => d.views, (d) => plural(d.views, "visite")) },
  ];

  return (
    <>
      <TodayCard daily={s.daily} currency={cur} />

      <KeyFigures stats={s} period={period} currency={cur} />

      <div className="grid grid-flow-row-dense grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3">
        <StatsChart title={isWeekly(days) ? "Semaine après semaine" : "Jour après jour"} curves={curves} className="lg:col-span-2" />
        <FunnelCard stats={s} />
        {/* Grand écran : deux colonnes indépendantes, chaque carte garde sa hauteur. */}
        <div className="contents xl:col-span-2 xl:flex xl:flex-col xl:gap-4">
          <ProductsCard products={s.products} currency={cur} />
          <FailuresCard failures={s.failures} />
        </div>
        <div className="contents xl:flex xl:flex-col xl:gap-4">
          <MethodsCard methods={s.methods} />
          <CountriesCard countries={s.countries} currency={cur} />
        </div>
      </div>

      {s.trackingSince ? (
        <p className="px-4 pt-1 text-center text-[13px] text-pretty text-ink-muted">
          Visites comptées depuis le {fullDay(s.trackingSince)}, sans cookie ni donnée personnelle.
        </p>
      ) : null}
    </>
  );
}

/** La journée en cours, avec hier pour comparer. Ne change pas avec la période choisie. */
function TodayCard({ daily, currency }: { daily: StoreStats["daily"]; currency: string }) {
  const none = { revenue: 0, sales: 0, views: 0 };
  const today = daily.at(-1) ?? none;
  const yesterday = daily.at(-2) ?? none;
  const cells = [
    { label: today.views > 1 ? "visites" : "visite", now: formatNumber(today.views), before: formatNumber(yesterday.views) },
    { label: today.sales > 1 ? "ventes" : "vente", now: formatNumber(today.sales), before: formatNumber(yesterday.sales) },
    { label: "de revenus", now: formatMoneyShort(today.revenue, currency), before: formatMoneyShort(yesterday.revenue, currency) },
  ];
  return (
    <Card as="section" aria-labelledby="aujourdhui" className="flex flex-col gap-3 px-1.5 pt-[15px] pb-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center lg:px-6 lg:py-5">
      <h2 id="aujourdhui" className="px-3 text-sm font-semibold text-ink-soft lg:px-0 lg:text-lg lg:tracking-[-0.02em] lg:text-ink">
        Aujourd&apos;hui
      </h2>
      {/* Trois parts égales, sauf si le montant a besoin de plus : il ne doit jamais être coupé. */}
      <ul className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(33.3%,auto)] divide-x divide-line-strong">
        {cells.map((c) => (
          <li key={c.label} className="flex min-w-0 flex-col px-3 lg:px-5">
            <strong className="truncate text-[21px] leading-[1.3] font-semibold tracking-[-0.03em] lg:text-[28px] lg:font-medium">{c.now}</strong>
            <span className="flex flex-col text-[13px] leading-[1.45] lg:flex-row lg:flex-wrap lg:gap-x-2 lg:text-sm">
              <span className="font-medium text-ink-soft">{c.label}</span>
              <span className="truncate text-ink-muted">hier {c.before}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function KeyFigures({ stats: s, period, currency }: { stats: StoreStats; period: (typeof PERIODS)[number]; currency: string }) {
  const visits = s.views.store + s.views.product + s.views.checkout;
  const basket = s.sales > 0 ? Math.round(s.revenue / s.sales) : 0;
  const basketBefore = s.salesPrev > 0 ? Math.round(s.revenuePrev / s.salesPrev) : 0;
  // Visites : on compare seulement si toute la période d'avant a été comptée.
  const dayBefore = new Date(`${s.from}T12:00:00Z`);
  dayBefore.setUTCDate(dayBefore.getUTCDate() - period.days);
  const countedBefore = s.trackingSince != null && s.trackingSince <= dayBefore.toISOString().slice(0, 10);

  const figures = [
    { label: "Revenus", value: s.revenue, money: true, trend: trend(s.revenue, s.revenuePrev) },
    { label: "Ventes", value: s.sales, trend: trend(s.sales, s.salesPrev) },
    { label: "Visites", value: visits, trend: countedBefore ? trend(visits, s.views.totalPrev) : null },
    { label: "Panier moyen", value: basket, money: true, trend: basket > 0 ? trend(basket, basketBefore) : null },
  ];
  const compared = figures.some((f) => f.trend != null);

  return (
    <section aria-label={`Chiffres clés sur ${period.label}`} className="flex flex-col gap-3 pt-1.5 lg:gap-4 lg:pt-1">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <PillNav
          ariaLabel="Période"
          items={PERIODS.map((p) => ({ href: p.key === "30j" ? PATH : `${PATH}?periode=${p.key}`, label: p.label, active: p.key === period.key }))}
        />
        {compared ? <p className="px-1 text-[13px] text-ink-muted">Les flèches comparent avec les {period.label} d&apos;avant.</p> : null}
      </div>

      {/* Téléphone : une liste. Les grands montants y tiennent toujours. */}
      <Card className="py-1 lg:hidden">
        <dl>
          {figures.map((f) => (
            <div key={f.label} className="flex min-h-[58px] items-center justify-between gap-3 border-t border-line first:border-0">
              <dt className="text-[14.5px] font-medium text-ink-soft">{f.label}</dt>
              <dd className="flex items-center">
                <strong className="text-lg font-semibold tracking-[-0.03em]">{f.money ? formatMoneyShort(f.value, currency) : formatNumber(f.value)}</strong>
                {compared ? <span className="flex w-[78px] justify-end">{f.trend != null ? <Trend value={f.trend} /> : null}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <div className="hidden grid-cols-2 gap-4 lg:grid xl:grid-cols-4">
        {figures.map((f) => (
          <StatCard key={f.label} label={f.label} value={f.money ? <Amount value={f.value} currency={currency} short /> : formatNumber(f.value)} trend={f.trend} />
        ))}
      </div>
    </section>
  );
}

/** Parcours d'achat : où les visiteurs s'arrêtent. */
function FunnelCard({ stats: s }: { stats: StoreStats }) {
  const steps = [
    { label: "Pages produit vues", value: s.views.product, next: "ouvrent la page de paiement" },
    { label: "Pages de paiement ouvertes", value: s.views.checkout, next: "lancent le paiement" },
    { label: "Paiements lancés", value: s.launched, next: "vont au bout" },
    { label: "Ventes", value: s.sales, next: null },
  ];
  const max = Math.max(...steps.map((step) => step.value));
  return (
    <Card as="section" aria-labelledby="parcours" className="flex flex-col gap-5">
      <CardHeader id="parcours" title="Parcours d'achat" description="Du premier regard à la vente" />
      {max === 0 ? (
        <EmptyLines>Le parcours de vos visiteurs s&apos;affichera dès les premières visites.</EmptyLines>
      ) : (
        <ol className="flex flex-1 flex-col justify-between gap-3">
          {steps.map((step, i) => {
            const after = steps[i + 1]?.value ?? 0;
            // Un lien de paiement partagé évite la page produit : l'étape suivante peut être plus grande.
            const passes = step.next && step.value > 0 && after <= step.value;
            return (
              <BarLine
                key={step.label}
                label={step.label}
                value={<strong className="font-semibold text-ink">{formatNumber(step.value)}</strong>}
                ratio={step.value / max}
                hint={passes ? `${formatPercent(after / step.value)} ${step.next}` : undefined}
              />
            );
          })}
        </ol>
      )}
    </Card>
  );
}

const PRODUCTS_SHOWN = 8;
const PRODUCT_COLUMNS: Column[] = [
  { label: "Produit" },
  { label: "Vues", right: true },
  { label: "Ventes", right: true },
  { label: "Taux d'achat", right: true },
  { label: "Revenus", right: true },
];

function ProductsCard({ products, currency }: { products: StoreStats["products"]; currency: string }) {
  const rows = products.slice(0, PRODUCTS_SHOWN).map((p) => {
    // Un lien de paiement partagé compte aussi comme une vue du produit.
    const views = p.views + p.checkoutViews;
    return { ...p, views, rate: views > 0 && p.sales <= views ? formatPercent(p.sales / views) : "—", href: `/dashboard/produits/${p.id}` };
  });
  const more = products.length - rows.length;
  return (
    <Card as="section" aria-labelledby="produits" className="flex flex-col gap-1 p-0 pt-[18px] pb-1.5 lg:col-span-2 lg:p-0 lg:pt-6 lg:pb-2">
      <CardHeader id="produits" title="Produits" description="Ceux qui rapportent le plus d'abord" className="px-[18px] pb-1.5 lg:px-[26px]" />
      {rows.length === 0 ? (
        <div className="flex flex-1 px-[18px] pb-3 lg:px-6 lg:pb-4">
          <EmptyLines>Les vues et les ventes de chaque produit s&apos;afficheront ici.</EmptyLines>
        </div>
      ) : (
        <>
          <ul className="px-[18px] lg:hidden">
            {rows.map((p) => (
              <li key={p.id} className="border-t border-line">
                <Link href={p.href} className="pressable flex min-h-[66px] items-center gap-3 py-2.5">
                  <Cover url={p.coverUrl} />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                    <span className="truncate text-[14.5px] font-semibold">{p.name}</span>
                    <span className="truncate text-[13px] text-ink-muted">
                      {plural(p.views, "vue")}, {plural(p.sales, "vente")}
                    </span>
                  </span>
                  <strong className="shrink-0 text-[14.5px] font-semibold tabular-nums">{formatMoneyShort(p.revenue, currency)}</strong>
                </Link>
              </li>
            ))}
          </ul>
          <DataTable columns={PRODUCT_COLUMNS} className="hidden lg:block">
            {rows.map((p) => (
              <DataRow key={p.id}>
                <th scope="row" className="w-1/2 max-w-0 text-left font-normal">
                  <Link href={p.href} className={cn("flex items-center gap-3", rowLink)}>
                    <Cover url={p.coverUrl} />
                    <span className="truncate font-semibold">{p.name}</span>
                  </Link>
                </th>
                <td className="text-right tabular-nums">{formatNumber(p.views)}</td>
                <td className="text-right tabular-nums">{formatNumber(p.sales)}</td>
                <td className="text-right whitespace-nowrap tabular-nums">{p.rate}</td>
                <td className="text-right font-semibold whitespace-nowrap tabular-nums">{formatMoneyShort(p.revenue, currency)}</td>
              </DataRow>
            ))}
          </DataTable>
          {more > 0 ? (
            <p className="border-t border-line px-[18px] py-3 text-sm text-ink-muted lg:mx-4 lg:px-2.5">
              Et {formatNumber(more)} {more > 1 ? "autres produits" : "autre produit"}.
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}

function Cover({ url }: { url: string | null }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-tint text-brand">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Package aria-hidden className="size-5" strokeWidth={1.7} />
      )}
    </span>
  );
}

function MethodsCard({ methods }: { methods: StoreStats["methods"] }) {
  return (
    <Card as="section" aria-labelledby="moyens" className="flex flex-col gap-5">
      <CardHeader id="moyens" title="Moyens de paiement" description="Part des paiements qui aboutissent" />
      {methods.length === 0 ? (
        <EmptyLines>Les opérateurs utilisés par vos clients s&apos;afficheront ici.</EmptyLines>
      ) : (
        <BarList>
          {methods.map((m) => {
            const network = findNetwork(m.network);
            const country = networkCountry(m.network);
            const ratio = m.attempts > 0 ? m.succeeded / m.attempts : 0;
            return (
              <BarLine
                key={m.network}
                icon={<NetworkTile network={network} size={42} />}
                label={network?.label ?? m.network}
                value={<strong className="font-semibold text-ink">{formatPercent(ratio)}</strong>}
                ratio={ratio}
                note={`${country ? `${country.name}, ` : ""}${formatNumber(m.succeeded)} sur ${formatNumber(m.attempts)}`}
              />
            );
          })}
        </BarList>
      )}
    </Card>
  );
}

function FailuresCard({ failures }: { failures: StoreStats["failures"] }) {
  const max = failures[0]?.count ?? 1;
  return (
    <Card as="section" aria-labelledby="echecs" className="flex flex-col gap-5">
      <CardHeader
        id="echecs"
        title="Paiements échoués"
        description="Pourquoi, et quoi proposer"
        action={
          failures.length > 0 ? (
            <ButtonLink href="/dashboard/commandes?statut=echouees" variant="secondary" size="sm">
              Voir
              <span className="-ml-1 max-xl:sr-only">les commandes</span>
            </ButtonLink>
          ) : null
        }
      />
      {failures.length === 0 ? (
        <EmptyLines>Aucun paiement échoué sur cette période.</EmptyLines>
      ) : (
        <ul className="grid gap-x-8 gap-y-5 xl:grid-cols-2">
          {failures.map((f) => (
            <BarLine key={f.code} label={failureLabel(f.code)} value={formatNumber(f.count)} ratio={f.count / max} hint={failureTip(f.code)} className="items-start" />
          ))}
        </ul>
      )}
    </Card>
  );
}

function CountriesCard({ countries, currency }: { countries: StoreStats["countries"]; currency: string }) {
  const max = countries[0]?.revenue || 1;
  return (
    <Card as="section" aria-labelledby="pays" className="flex flex-col gap-5">
      <CardHeader id="pays" title="Pays des acheteurs" description="Ventes et revenus par pays" />
      {countries.length === 0 ? (
        <EmptyLines>Les pays de vos acheteurs s&apos;afficheront ici.</EmptyLines>
      ) : (
        <BarList>
          {countries.map((c) => (
            <BarLine
              key={c.country}
              icon={<Flag code={c.country} className="h-[22px] w-8 rounded-[5px]" />}
              label={findCountry(c.country)?.name ?? c.country}
              value={<strong className="font-semibold text-ink">{formatMoneyShort(c.revenue, currency)}</strong>}
              ratio={c.revenue / max}
              note={plural(c.sales, "vente")}
            />
          ))}
        </BarList>
      )}
    </Card>
  );
}

function StatsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <SkeletonCard className="h-[124px] lg:h-[98px]" />
      <div className="flex gap-1.5 pt-1.5 lg:pt-1">
        {PERIODS.map((p) => (
          <div key={p.key} className="h-10 w-[86px] rounded-full border border-line-strong bg-white" />
        ))}
      </div>
      <SkeletonCard className="h-[244px] lg:hidden" />
      <div className="hidden grid-cols-2 gap-4 lg:grid xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} className="h-[121px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3">
        <SkeletonCard className="h-[360px] lg:col-span-2" />
        <SkeletonCard className="hidden h-[360px] xl:block" />
      </div>
    </div>
  );
}
