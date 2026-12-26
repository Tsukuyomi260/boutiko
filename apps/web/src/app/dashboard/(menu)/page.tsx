import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, ChevronRight, Package, Plus, ShoppingBag } from "lucide-react";
import { BarLine, EmptyLines } from "@/components/charts/bar-line";
import { MiniBars } from "@/components/charts/mini-bars";
import { WeekBars } from "@/components/charts/week-bars";
import { BalanceCard } from "@/components/dashboard/balance-card";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { Page, PageHeader } from "@/components/dashboard/page";
import { RevenueCard } from "@/components/dashboard/revenue-card";
import { ShareStep } from "@/components/dashboard/share-step";
import { Greeting } from "@/components/dashboard/store-identity";
import { Flag } from "@/components/storefront/flag";
import { NetworkTile } from "@/components/storefront/network-logo";
import { Amount } from "@/components/ui/amount";
import { OrderStatusBadge, OrderStatusText } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Trend } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { getDashboardData, type DashboardData, type RecentOrder } from "@/lib/dashboard";
import { formatMoneyShort, formatNumber } from "@/lib/format";
import { checkoutUrl } from "@/lib/links";
import { getStats } from "@/lib/stats";
import { getMyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Vue d'ensemble" };

export default function DashboardPage() {
  return (
    <Page>
      <PageHeader
        titleInPhoneHeader
        title={
          <Suspense fallback="Bonjour">
            <Greeting />
          </Suspense>
        }
        description="Voici ce qui se passe dans votre boutique."
        actions={
          <ButtonLink href={ADD_PRODUCT_HREF} className="pl-[18px]">
            <Plus aria-hidden className="turn" strokeWidth={2.3} />
            Ajouter un produit
          </ButtonLink>
        }
      />
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
      <LiveRefresh hidden />
    </Page>
  );
}

/** Une ligne de cartes : côte à côte sur grand écran, dans l'ordre de la page sinon. */
const ROW = "contents xl:grid xl:gap-4";

async function Overview() {
  const store = await getMyStore();
  if (!store) return null;
  // Sans les statistiques, le solde et les commandes restent utiles : la page ne s'arrête pas.
  const stats = await getStats(store, 30).catch(() => null);
  const d = await getDashboardData(store, stats);
  const cur = d.currency;
  const starting = d.totalOrders === 0 && !(d.publishedCount > 0 && store.linkSharedAt);

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4 xl:flex xl:flex-col">
      {starting ? (
        <GettingStarted
          published={d.publishedCount}
          shareUrl={d.latestPublished ? checkoutUrl(store.slug, d.latestPublished.slug) : null}
          shareName={d.latestPublished?.name ?? store.name}
          className="lg:col-span-2"
        />
      ) : null}

      <div className={cn(ROW, "xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_minmax(0,1fr)]")}>
        <BalanceCard revenue={d.revenueTotal} available={d.available} pending={d.pending} currency={cur} started={d.salesTotal > 0} className="lg:col-span-2 xl:col-span-1" />
        <TodayStrip today={d.today} currency={cur} />
        <TodayCard today={d.today} currency={cur} />
        <MonthSalesCard data={d} />
      </div>

      <WeekCard week={d.week} currency={cur} />

      <div className={cn(ROW, "xl:grid-cols-[minmax(0,2.05fr)_minmax(0,1fr)]")}>
        {d.ranges ? (
          <RevenueCard
            ranges={d.ranges}
            currency={cur}
            note={d.salesTotal > 0 ? `${formatMoneyShort(d.revenueTotal, cur)} depuis l'ouverture de la boutique` : undefined}
            className="hidden lg:col-span-2 lg:block xl:col-span-1"
          />
        ) : (
          <Card className="flex items-center justify-center text-center text-[15px] text-ink-muted lg:col-span-2 lg:min-h-[300px] xl:col-span-1">
            Les courbes ne répondent pas pour le moment. Elles reviennent toutes seules.
          </Card>
        )}
        <MethodsCard methods={d.methods} className="order-3 lg:order-4 xl:order-none" />
      </div>

      <div className={cn(ROW, "xl:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)]")}>
        <OrdersCard orders={d.recentOrders} currency={cur} className="order-2 lg:order-3 lg:col-span-2 xl:order-none xl:col-span-1" />
        <BestSellerCard product={d.topProduct} className="order-4 lg:order-5 xl:order-none" />
      </div>

      {/* Téléphone : le reste des chiffres est dans Statistiques. */}
      <ButtonLink href="/dashboard/statistiques" variant="secondary" size="lg" className="order-5 lg:hidden">
        Voir toutes les statistiques
        <ChevronRight aria-hidden className="nudge" strokeWidth={2.2} />
      </ButtonLink>
    </div>
  );
}

type Today = DashboardData["today"];

/** Téléphone : la journée en trois chiffres. */
function TodayStrip({ today, currency }: { today: Today; currency: string }) {
  const cells = [
    { value: formatMoneyShort(today.revenue, currency), label: "aujourd'hui" },
    { value: formatNumber(today.sales), label: today.sales > 1 ? "ventes" : "vente" },
    { value: formatNumber(today.views), label: today.views > 1 ? "visites" : "visite" },
  ];
  return (
    // Trois parts égales, sauf si le montant a besoin de plus : il ne doit jamais être coupé.
    <section aria-label="Aujourd'hui" className="grid grid-cols-[minmax(33.3%,auto)_minmax(0,1fr)_minmax(0,1fr)] divide-x divide-line-strong rounded-card border border-line-strong bg-white px-1.5 py-[15px] lg:hidden">
      {cells.map((c) => (
        <div key={c.label} className="flex min-w-0 flex-col items-center px-1">
          <strong className="max-w-full truncate text-lg leading-[1.35] font-semibold tracking-[-0.03em]">{c.value}</strong>
          <span className="text-[13px] leading-[1.4] text-ink-muted">{c.label}</span>
        </div>
      ))}
    </section>
  );
}

function TodayCard({ today, currency }: { today: Today; currency: string }) {
  return (
    <Card as="section" aria-labelledby="aujourdhui" className="hidden flex-col justify-between gap-5 lg:flex lg:px-6 lg:py-[22px]">
      <div className="flex flex-col gap-1">
        <h2 id="aujourdhui" className="text-[15px] font-semibold text-ink-soft">
          Aujourd&apos;hui
        </h2>
        <strong className="text-[34px] leading-[1.2] font-medium tracking-[-0.04em]">
          <Amount value={today.revenue} currency={currency} short />
        </strong>
      </div>
      <dl className="grid grid-cols-2 gap-x-3.5">
        {[
          { value: today.sales, label: today.sales > 1 ? "ventes" : "vente" },
          { value: today.views, label: today.views > 1 ? "visites" : "visite" },
        ].map((c) => (
          <div key={c.label} className="flex flex-col-reverse border-t border-line-strong pt-3.5">
            <dt className="text-[13.5px] text-ink-muted">{c.label}</dt>
            <dd className="text-[22px] leading-[1.3] font-semibold tracking-[-0.03em]">{formatNumber(c.value)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function MonthSalesCard({ data }: { data: DashboardData }) {
  return (
    <Card as="section" aria-labelledby="ventes-30" className="hidden flex-col justify-between gap-5 lg:flex lg:px-6 lg:py-[22px]">
      <div className="flex flex-col gap-1">
        <h2 id="ventes-30" className="text-[15px] font-semibold text-ink-soft">
          Ventes sur 30&nbsp;jours
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <strong className="text-[34px] leading-[1.2] font-medium tracking-[-0.04em]">{formatNumber(data.sales30)}</strong>
          {data.salesTrend != null ? <Trend value={data.salesTrend} /> : null}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <MiniBars values={data.dailySales30} />
        <span className="text-[13px] text-ink-muted">{data.sales30 > 0 ? "En foncé\u00a0: les 7 derniers jours" : "Une barre par jour"}</span>
      </div>
    </Card>
  );
}

/** Téléphone : la semaine en barres. */
function WeekCard({ week, currency }: { week: DashboardData["week"]; currency: string }) {
  if (week.days.length === 0) return null;
  return (
    <Card as="section" aria-labelledby="semaine" className="flex flex-col gap-3.5 pt-[17px] pb-3.5 lg:hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h2 id="semaine" className="text-sm font-semibold text-ink-soft">
            7 derniers jours
          </h2>
          <strong className="text-[25px] leading-[1.25] font-medium tracking-[-0.03em]">
            <Amount value={week.total} currency={currency} short />
          </strong>
        </div>
        {week.trend != null ? <Trend value={week.trend} /> : null}
      </div>
      <WeekBars days={week.days} />
    </Card>
  );
}

function MethodsCard({ methods, className }: { methods: DashboardData["methods"]; className?: string }) {
  const shown = methods.slice(0, 4);
  const rest = methods.slice(4).reduce((n, m) => n + m.sales, 0);
  const max = shown[0]?.sales ?? 1;
  return (
    <Card as="section" aria-labelledby="moyens" className={cn("flex flex-col gap-5", className)}>
      <CardHeader id="moyens" title="Moyens de paiement" description="Nombre de ventes sur 30 jours" />
      {shown.length === 0 ? (
        <EmptyLines>Les opérateurs utilisés par vos clients s&apos;afficheront ici.</EmptyLines>
      ) : (
        <ul className="flex flex-1 flex-col justify-evenly gap-5">
          {shown.map(({ network, sales }) => (
            <BarLine key={network.brand} icon={<NetworkTile network={network} size={42} />} label={network.label} value={formatNumber(sales)} ratio={sales / max} />
          ))}
          {rest > 0 ? <li className="text-sm text-ink-muted">Et {rest} par d&apos;autres moyens.</li> : null}
        </ul>
      )}
    </Card>
  );
}

const orderHref = (o: RecentOrder) => `/dashboard/commandes/${o.number}`;

function OrdersCard({ orders, currency, className }: { orders: RecentOrder[]; currency: string; className?: string }) {
  return (
    <Card as="section" aria-labelledby="dernieres-commandes" className={cn("p-0 lg:p-0 lg:pt-[22px] lg:pb-2", className)}>
      <div className="flex items-center justify-between gap-3 px-[18px] pt-[15px] pb-1 lg:px-[26px] lg:pt-0 lg:pb-2.5">
        <h2 id="dernieres-commandes" className="text-[16.5px] font-semibold tracking-[-0.02em] lg:text-lg">
          Dernières commandes
        </h2>
        {orders.length > 0 ? (
          <Link
            href="/dashboard/commandes"
            className="pressable -my-2 flex h-11 items-center gap-1.5 rounded-full text-sm font-semibold text-brand lg:my-0 lg:h-10 lg:border lg:border-line-strong lg:pr-3 lg:pl-4 lg:text-ink lg:hover:bg-line"
          >
            Tout voir
            <ChevronRight aria-hidden className="hidden size-4 lg:block" strokeWidth={2.2} />
          </Link>
        ) : null}
      </div>

      {orders.length === 0 ? (
        <EmptyState bare icon={ShoppingBag} title="Pas encore de commande">
          Partagez le lien de paiement de vos produits sur WhatsApp&nbsp;: vos ventes apparaîtront ici.
        </EmptyState>
      ) : (
        <>
          {/* Téléphone : liste */}
          <ul className="px-[18px] lg:hidden">
            {orders.slice(0, 4).map((o) => (
              <li key={o.id} className="border-t border-line">
                <Link href={orderHref(o)} className="pressable flex h-[66px] items-center gap-3">
                  <NetworkTile network={o.network} />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                    <span className="truncate text-[14.5px] font-semibold">{o.customer}</span>
                    <span className="truncate text-[13px] text-ink-muted">{o.product}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end leading-[1.4]">
                    <strong className="text-[14.5px] font-semibold tabular-nums">{formatMoneyShort(o.amount, currency)}</strong>
                    <OrderStatusText status={o.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Ordinateur : tableau */}
          <div className="hidden overflow-x-auto px-4 lg:block">
            <table className="w-full min-w-[590px] border-separate border-spacing-0 text-[14.5px]">
              <thead>
                <tr className="text-left text-[13px] text-ink-muted">
                  {["Client", "Paiement", "Montant", "Statut", "Reçue"].map((h) => (
                    <th key={h} scope="col" className={cn("border-b border-line px-[7px] py-2 font-medium first:pl-2.5 last:pr-2.5 min-[1380px]:px-2.5", (h === "Montant" || h === "Reçue") && "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="group relative [&>*]:h-[68px] [&>*]:border-b [&>*]:border-line [&>*]:px-[7px] min-[1380px]:[&>*]:px-2.5 [&>*:first-child]:pl-2.5 [&>*:last-child]:pr-2.5 last:[&>*]:border-0">
                    <th scope="row" className="max-w-0 min-w-[190px] text-left font-normal">
                      {/* Toute la ligne est cliquable. */}
                      <Link href={orderHref(o)} className="flex items-center gap-3 after:absolute after:inset-0 after:rounded-[14px] hover:after:bg-brand/4">
                        <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-tint text-[13px] font-bold text-brand min-[1380px]:flex">
                          {o.initials}
                        </span>
                        <span className="flex min-w-0 flex-col leading-[1.4]">
                          <span className="truncate font-semibold">{o.customer}</span>
                          <span className="truncate text-[13px] text-ink-muted">{o.product}</span>
                        </span>
                      </Link>
                    </th>
                    <td>
                      <span className="flex items-center gap-[11px]">
                        <NetworkTile network={o.network} size={36} />
                        <span className="flex flex-col leading-[1.4] whitespace-nowrap">
                          <span className="font-medium">{o.network?.label ?? "Pas choisi"}</span>
                          {o.country ? (
                            <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                              <Flag code={o.country.code} className="h-[11px] w-[17px] rounded-[2px]" />
                              {o.country.name}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </td>
                    <td className="text-right font-semibold whitespace-nowrap tabular-nums">{formatMoneyShort(o.amount, currency)}</td>
                    <td>
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="text-right text-[13px] whitespace-nowrap text-ink-muted">{o.when}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function BestSellerCard({ product, className }: { product: DashboardData["topProduct"]; className?: string }) {
  const sales = product ? `${formatNumber(product.sales)} vente${product.sales > 1 ? "s" : ""}` : "";
  const cover = product?.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={product.coverUrl} alt="" loading="lazy" className="size-full object-cover" />
  ) : (
    <Package aria-hidden className="size-8" strokeWidth={1.5} />
  );
  return (
    <Card as="section" aria-labelledby="plus-vendu" className={cn("flex flex-col gap-3 lg:gap-4 lg:px-6 lg:pt-[22px]", !product && "hidden lg:flex", className)}>
      <CardHeader id="plus-vendu" title="Le plus vendu" description="Sur 30 jours" />
      {product ? (
        <>
          <Link href={`/dashboard/produits/${product.id}`} className="pressable flex items-center gap-3.5 lg:hidden">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-tint text-brand">{cover}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <strong className="line-clamp-2 text-[15px] leading-[1.35] font-semibold">{product.name}</strong>
              <span className="text-sm text-ink-muted">{sales}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-ink-muted" strokeWidth={2} />
          </Link>
          <div className="hidden h-[252px] items-center justify-center overflow-hidden rounded-[20px] bg-tint text-brand lg:flex">{cover}</div>
          <div className="hidden items-baseline justify-between gap-3 lg:flex">
            <strong className="line-clamp-2 text-[15px] leading-[1.4] font-semibold">{product.name}</strong>
            <span className="shrink-0 text-sm text-ink-muted">{sales}</span>
          </div>
          <ButtonLink href={`/dashboard/produits/${product.id}`} variant="secondary" className="mt-auto hidden lg:inline-flex">
            Voir le produit
          </ButtonLink>
        </>
      ) : (
        <EmptyLines>Votre meilleure vente apparaîtra ici.</EmptyLines>
      )}
    </Card>
  );
}

/** Tant qu'il n'y a aucune commande : les 3 étapes pour vendre. */
function GettingStarted({ published, shareUrl, shareName, className }: { published: number; shareUrl: string | null; shareName: string; className?: string }) {
  const steps: { done: boolean; label: string; action?: React.ReactNode }[] = [
    { done: true, label: "Créer votre boutique" },
    {
      done: published > 0,
      label: "Mettre un produit en ligne",
      action: (
        <ButtonLink href={ADD_PRODUCT_HREF} size="sm">
          Ajouter
        </ButtonLink>
      ),
    },
    {
      done: false,
      label: "Partager le lien de paiement",
      // Pas encore de produit en ligne : rien à partager.
      action: shareUrl ? <ShareStep url={shareUrl} name={shareName} /> : undefined,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <Card as="section" aria-labelledby="premiers-pas" className={cn("flex flex-col gap-4 lg:gap-5", className)}>
      <div className="flex items-center justify-between gap-4">
        <h2 id="premiers-pas" className="text-[17px] font-semibold tracking-[-0.02em] lg:text-lg">
          Vos premiers pas
        </h2>
        <div className="flex items-center gap-2.5 text-sm font-semibold text-ink-soft">
          <span aria-hidden className="flex gap-1">
            {steps.map((s) => (
              <span key={s.label} className={cn("h-[5px] w-7 rounded-full", s.done ? "bg-brand" : "bg-tint-strong")} />
            ))}
          </span>
          {doneCount} sur {steps.length}
        </div>
      </div>
      <ol className="grid gap-2 lg:grid-cols-3 lg:gap-3">
        {steps.map((s, i) => (
          <li key={s.label} className={cn("flex min-h-[60px] items-center gap-3 rounded-[18px] py-2.5 pr-2.5 pl-3", s.done ? "bg-tint" : "bg-canvas")}>
            <span
              aria-hidden
              className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold", s.done ? "bg-brand text-white" : "bg-white text-ink-muted")}
            >
              {s.done ? <Check className="size-[18px]" strokeWidth={2.8} /> : i + 1}
            </span>
            <span className={cn("flex-1 text-[14.5px] leading-snug font-semibold", !s.done && !s.action && "text-ink-muted")}>
              {s.label}
              {s.done ? <span className="sr-only"> : fait</span> : null}
            </span>
            {!s.done ? s.action : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <div className="grid gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="h-[190px] rounded-[28px] bg-brand lg:col-span-2 lg:h-[216px] lg:rounded-panel xl:col-span-1" />
        <SkeletonCard className="h-[80px] lg:h-[216px]" />
        <SkeletonCard className="hidden h-[216px] lg:block" />
      </div>
      <SkeletonCard className="h-[190px] lg:hidden" />
      <div className="grid gap-3 lg:gap-4 xl:grid-cols-[minmax(0,2.05fr)_minmax(0,1fr)]">
        <SkeletonCard className="h-[300px] lg:h-[390px]" />
        <SkeletonCard className="hidden h-[390px] xl:block" />
      </div>
    </div>
  );
}
