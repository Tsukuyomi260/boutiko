import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Banknote, Bell, Check, Package, Plus, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { LineChart } from "@/components/charts/line-chart";
import { WeekBars } from "@/components/charts/week-bars";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { ShareStep } from "@/components/dashboard/share-step";
import { Greeting, OwnerInitial } from "@/components/dashboard/store-identity";
import { OrderStatusBadge } from "@/components/ui/badge";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard, Trend } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { getDashboardData } from "@/lib/dashboard";
import { formatMoney, formatMoneyShort, formatNumber, formatTrend } from "@/lib/format";
import { checkoutUrl } from "@/lib/links";
import { getMyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Vue d'ensemble" };

export default function DashboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-6 lg:px-8 lg:py-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[22px] font-bold tracking-[-0.02em]">
            <Suspense fallback="Bonjour">
              <Greeting />
            </Suspense>
          </h1>
          <p className="flex items-center gap-2 text-[13px] text-ink-muted">
            Voici ce qui se passe dans votre boutique.
            <LiveRefresh className="py-0.5" />
          </p>
        </div>
        <div className="hidden items-center gap-2.5 lg:flex">
          <ButtonLink href={ADD_PRODUCT_HREF}>
            <Plus aria-hidden className="turn" strokeWidth={2.4} />
            Ajouter un produit
          </ButtonLink>
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="pressable flex size-11 items-center justify-center rounded-field border border-line-strong text-ink hover:bg-sidebar"
          >
            <Bell aria-hidden className="size-5" strokeWidth={1.8} />
          </Link>
          <span className="flex size-11 items-center justify-center rounded-full bg-tint text-sm font-bold text-brand">
            <Suspense fallback={null}>
              <OwnerInitial />
            </Suspense>
          </span>
        </div>
      </div>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  const store = await getMyStore();
  if (!store) return null;
  const d = await getDashboardData(store);
  const cur = d.currency;

  return (
    <>
      {d.totalOrders === 0 && !(d.publishedCount > 0 && store.linkSharedAt) ? (
        <GettingStarted
          published={d.publishedCount}
          shareUrl={d.latestPublished ? checkoutUrl(store.slug, d.latestPublished.slug) : null}
          shareName={d.latestPublished?.name ?? store.name}
        />
      ) : null}

      {/* Téléphone : chiffre d'affaires en grand */}
      <Card variant="brand" className="flex flex-col gap-1 rounded-panel p-4 lg:hidden">
        <span className="text-[13px] text-[#cdedea]">Chiffre d&apos;affaires total</span>
        <strong className="text-[30px] leading-tight font-bold tabular-nums tracking-[-0.02em]">{formatMoney(d.revenueTotal, cur)}</strong>
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <span aria-hidden className="size-2 rounded-full bg-accent" />
          {d.salesTotal === 0
            ? "Vos ventes s'afficheront ici"
            : `${formatNumber(d.salesTotal)} vente${d.salesTotal > 1 ? "s" : ""} · aujourd'hui ${formatMoneyShort(d.revenueToday, cur)}`}
        </span>
        <div className="mt-2.5 grid grid-cols-2 border-t border-white/15 pt-2.5">
          <div className="flex flex-col">
            <span className="text-xs text-[#cdedea]">30 derniers jours</span>
            <strong className="text-base font-bold tabular-nums">{formatMoneyShort(d.revenue30, cur)}</strong>
            {d.revenueTrend != null ? <span className="text-[11px] font-semibold text-accent">{formatTrend(d.revenueTrend)}</span> : null}
          </div>
          <Link href="/dashboard/retraits" className="flex flex-col border-l border-white/15 pl-3">
            <span className="text-xs text-[#cdedea]">Solde disponible</span>
            <span className="flex items-baseline gap-2">
              <strong className="text-base font-bold tabular-nums">{formatMoneyShort(d.available, cur)}</strong>
              {d.available > 0 ? <span className="text-xs font-semibold text-accent">Retirer</span> : null}
            </span>
          </Link>
        </div>
      </Card>

      {/* Ordinateur : 4 statistiques */}
      <div className="hidden grid-cols-2 gap-3.5 lg:grid xl:grid-cols-4">
        <StatCard
          label="Chiffre d'affaires total"
          value={formatMoneyShort(d.revenueTotal, cur)}
          icon={<Banknote />}
          action={
            d.revenueToday > 0 ? (
              <span className="text-xs font-semibold text-brand-2">+{formatMoneyShort(d.revenueToday, cur)} aujourd&apos;hui</span>
            ) : undefined
          }
        />
        <StatCard
          label="Revenus · 30 jours"
          value={formatMoneyShort(d.revenue30, cur)}
          trend={d.revenueTrend ?? undefined}
          icon={<TrendingUp />}
        />
        <StatCard label="Ventes · 30 jours" value={formatNumber(d.sales30)} trend={d.salesTrend ?? undefined} icon={<ShoppingBag />} />
        <StatCard
          label="Solde disponible"
          value={formatMoneyShort(d.available, cur)}
          icon={<Wallet />}
          action={
            d.available > 0 ? (
              <Link href="/dashboard/retraits" className="text-xs font-semibold text-brand-2 hover:text-brand">
                Retirer
              </Link>
            ) : undefined
          }
        />
      </div>

      {/* Ventes : courbe (ordinateur) + 7 derniers jours (partout) */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] lg:gap-6">
        <section
          aria-labelledby="sales-title"
          className="flex min-w-0 flex-col gap-4 rounded-card border border-line-strong p-4 lg:gap-5 lg:rounded-none lg:border-0 lg:p-0"
        >
          <div className="flex flex-col gap-1">
            <h2 id="sales-title" className="text-base font-bold lg:text-[17px]">
              Vos ventes
            </h2>
            <p className="text-[13px] text-ink-muted">Sur les 30 derniers jours</p>
            <strong className="mt-2 text-[28px] leading-none font-semibold tabular-nums tracking-[-0.03em] lg:mt-3 lg:text-[40px]">
              {formatMoney(d.revenue30, cur)}
            </strong>
            {d.revenueTrend != null ? (
              <span
                className={cn(
                  "mt-1 flex items-center gap-1.5 text-[13px] font-semibold",
                  d.revenueDelta >= 0 ? "text-brand-2" : "text-danger",
                )}
              >
                <span aria-hidden className={cn("size-2 rounded-full", d.revenueDelta >= 0 ? "bg-accent" : "bg-danger")} />
                {d.revenueDelta >= 0 ? "+" : "−"}
                {formatMoneyShort(Math.abs(d.revenueDelta), cur)} par rapport au mois dernier
              </span>
            ) : null}
          </div>
          <LineChart
            ariaLabel="Évolution des revenus sur 30 jours"
            series={[{ label: "Revenus", colorClass: "text-brand", values: d.series30 }]}
            xLabels={d.xLabels}
            highlight={d.peak ?? undefined}
            details={d.details30}
          />
        </section>

        <Card className="flex flex-col gap-3 lg:gap-4 lg:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-bold tracking-[-0.01em]">7 derniers jours</h2>
              <strong className="text-[22px] leading-none font-bold tabular-nums tracking-[-0.02em] lg:text-[26px]">
                {formatMoneyShort(d.week7Total, cur)}
              </strong>
            </div>
            <div className="flex flex-col items-end gap-1">
              {d.week7Trend != null ? <Trend value={d.week7Trend} /> : null}
              <span className="text-[13px] text-ink-muted">
                {d.week7Count} vente{d.week7Count > 1 ? "s" : ""}
              </span>
            </div>
          </div>
          <WeekBars days={d.week} className="h-[88px]" />
        </Card>
      </div>

      {/* Téléphone : actions rapides */}
      <div className="grid grid-cols-2 gap-2.5 lg:hidden">
        <Link href={ADD_PRODUCT_HREF} className={buttonClasses({ variant: "secondary", size: "lg", className: "border-0 bg-subtle text-sm" })}>
          <Plus aria-hidden className="turn text-brand" strokeWidth={2.4} />
          Ajouter un produit
        </Link>
        <Link href="/dashboard/produits" className={buttonClasses({ variant: "secondary", size: "lg", className: "border-0 bg-subtle text-sm" })}>
          <Package aria-hidden className="text-brand" />
          Mes produits
        </Link>
      </div>

      {/* Commandes + produit phare */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
        <section aria-labelledby="orders-title" className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="orders-title" className="text-base font-bold lg:text-[17px]">
              Dernières commandes
            </h2>
            {d.recentOrders.length > 0 ? (
              <Link href="/dashboard/commandes" className="text-[13px] font-semibold text-brand-2">
                Tout voir
              </Link>
            ) : null}
          </div>

          {d.recentOrders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-tint text-brand">
                <ShoppingBag aria-hidden className="size-5" strokeWidth={1.8} />
              </span>
              <strong className="text-[15px] font-semibold">Pas encore de commande</strong>
              <span className="max-w-[320px] text-[13px] text-ink-muted">
                Partagez le lien de paiement de vos produits sur WhatsApp : vos ventes apparaîtront ici.
              </span>
            </div>
          ) : (
            <>
              {/* Téléphone : liste */}
              <ul className="flex flex-col lg:hidden">
                {d.recentOrders.slice(0, 4).map((o) => (
                  <li key={o.id} className="border-b border-subtle last:border-0">
                    <Link href={`/dashboard/commandes/${o.number}`} className="flex items-center gap-3 py-3">
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold",
                          o.status === "paid" ? "bg-tint text-brand" : "bg-subtle text-ink-soft",
                        )}
                      >
                        {o.initials}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold">{o.customer}</span>
                        <span className="truncate text-xs text-ink-muted">
                          {o.product} · {o.when}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <strong className="text-sm font-bold tabular-nums">{formatMoneyShort(o.amount, cur)}</strong>
                        <OrderStatusBadge status={o.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              {/* Ordinateur : tableau */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[620px] border-collapse text-[13px]">
                  <thead>
                    <tr className="text-left text-ink-muted">
                      {["N°", "Produit", "Client", "Paiement", "Montant", "Statut"].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className={cn("border-b border-line px-2 py-2.5 font-medium", h === "Montant" && "text-right")}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.recentOrders.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-sidebar">
                        <td className="border-b border-subtle px-2 py-3 text-ink-muted">#{o.number}</td>
                        <td className="border-b border-subtle px-2 py-3 font-medium">{o.product}</td>
                        <td className="border-b border-subtle px-2 py-3">{o.customer}</td>
                        <td className="border-b border-subtle px-2 py-3">{o.method}</td>
                        <td className="border-b border-subtle px-2 py-3 text-right font-semibold tabular-nums">
                          {formatMoneyShort(o.amount, cur)}
                        </td>
                        <td className="border-b border-subtle px-2 py-3">
                          <OrderStatusBadge status={o.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <Card variant="subtle" className="hidden flex-col gap-3.5 rounded-[16px] p-[18px] lg:flex">
          <CardHeader title="Produit le plus vendu" description="Sur 30 jours" />
          {d.topProduct ? (
            <>
              <div className="flex aspect-square max-h-[180px] items-center justify-center overflow-hidden rounded-[12px] bg-white text-brand">
                {d.topProduct.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.topProduct.coverUrl} alt="" className="size-full object-cover" />
                ) : (
                  <Package aria-hidden className="size-10" strokeWidth={1.4} />
                )}
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="truncate text-[15px] font-semibold">{d.topProduct.name}</strong>
                <span className="shrink-0 text-[13px] text-ink-soft">
                  {d.topProduct.sales} vente{d.topProduct.sales > 1 ? "s" : ""}
                </span>
              </div>
              <ButtonLink href={`/dashboard/produits/${d.topProduct.id}`} variant="secondary">
                Voir le produit
              </ButtonLink>
            </>
          ) : (
            <p className="text-[13px] leading-relaxed text-ink-muted">Votre meilleure vente apparaîtra ici.</p>
          )}
        </Card>
      </div>
    </>
  );
}

/** Tant qu'il n'y a aucune commande : les 3 étapes pour vendre. */
function GettingStarted({ published, shareUrl, shareName }: { published: number; shareUrl: string | null; shareName: string }) {
  const steps: { done: boolean; label: string; href?: string; action?: React.ReactNode }[] = [
    { done: true, label: "Créer votre boutique" },
    { done: published > 0, label: "Mettre un produit en ligne", href: ADD_PRODUCT_HREF },
    {
      done: false,
      label: "Partager le lien de paiement sur WhatsApp",
      // Pas encore de produit en ligne : rien à partager.
      action: shareUrl ? <ShareStep url={shareUrl} name={shareName} /> : undefined,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="start-title" className="flex flex-col gap-3 rounded-panel border border-line-strong p-4 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="start-title" className="text-base font-bold">
          Vos premiers pas
        </h2>
        <span className="text-[13px] font-semibold text-brand-2 tabular-nums">
          {doneCount}/{steps.length}
        </span>
      </div>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="flex flex-col">
        {steps.map((s) => {
          const content = (
            <>
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border",
                  s.done ? "border-transparent bg-accent text-accent-ink" : "border-line-strong",
                )}
              >
                {s.done ? <Check aria-hidden className="size-4" strokeWidth={3} /> : null}
              </span>
              <span className={cn("text-sm", s.done ? "text-ink-muted line-through" : "font-semibold")}>{s.label}</span>
            </>
          );
          return (
            <li key={s.label}>
              {s.action && !s.done ? (
                <div className="flex min-h-12 items-center gap-3">
                  {content}
                  <span className="ml-auto">{s.action}</span>
                </div>
              ) : s.href && !s.done ? (
                <Link href={s.href} className="pressable flex h-12 items-center gap-3 rounded-field">
                  {content}
                </Link>
              ) : (
                <span className="flex h-12 items-center gap-3">{content}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4 lg:gap-6">
      <div className="h-[150px] rounded-panel bg-subtle lg:hidden" />
      <div className="hidden grid-cols-4 gap-3.5 lg:grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[76px] rounded-card bg-subtle" />
        ))}
      </div>
      <div className="h-[180px] rounded-card bg-subtle lg:h-[300px]" />
    </div>
  );
}
