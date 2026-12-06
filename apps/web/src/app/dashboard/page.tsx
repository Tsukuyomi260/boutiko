import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, Eye, Plus, Search, Share2, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { LineChart } from "@/components/charts/line-chart";
import { WeekBars } from "@/components/charts/week-bars";
import { OrderStatusBadge } from "@/components/ui/badge";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { StatCard, Trend } from "@/components/ui/stat-card";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { Greeting, OwnerInitial } from "@/components/dashboard/store-identity";
import { formatMoney, formatMoneyShort, formatNumber, formatTrend } from "@/lib/format";
import {
  last7Days,
  recentOrders,
  revenueSeries,
  sales7dCount,
  sales7dTotal,
  stats,
  store,
  topProduct,
  visitorsSeries,
} from "@/lib/mock/dashboard";

export const metadata: Metadata = { title: "Vue d'ensemble" };

const cur = store.currency;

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
          <p className="text-[13px] text-ink-muted">
            <span className="lg:hidden">{stats.newOrders} nouvelles commandes depuis hier</span>
            <span className="hidden lg:inline">Voici ce qui se passe dans votre boutique aujourd&apos;hui</span>
          </p>
        </div>
        <div className="hidden items-center gap-2.5 lg:flex">
          <ButtonLink href={ADD_PRODUCT_HREF}>
            <Plus aria-hidden strokeWidth={2.4} />
            Ajouter un produit
          </ButtonLink>
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="flex size-11 items-center justify-center rounded-field border border-line-strong text-ink transition-colors hover:bg-sidebar"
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

      {/* Téléphone : revenus en grand */}
      <Card variant="brand" className="flex flex-col gap-1 rounded-panel p-4 lg:hidden">
        <span className="text-[13px] text-[#cdedea]">Revenus · 30 derniers jours</span>
        <strong className="text-[28px] leading-tight font-bold tabular-nums tracking-[-0.02em]">
          {formatMoneyShort(stats.revenue30d, cur)}
        </strong>
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <span aria-hidden className="size-2 rounded-full bg-accent" />
          {formatTrend(stats.revenueTrend)} par rapport au mois dernier
        </span>
        <div className="mt-2.5 grid grid-cols-2 border-t border-white/15 pt-2.5">
          <div className="flex flex-col">
            <span className="text-xs text-[#cdedea]">Ventes</span>
            <strong className="text-base font-bold tabular-nums">{formatNumber(stats.sales30d)}</strong>
          </div>
          <Link href="/dashboard/retraits" className="flex flex-col border-l border-white/15 pl-3">
            <span className="text-xs text-[#cdedea]">Solde disponible</span>
            <span className="flex items-baseline gap-2">
              <strong className="text-base font-bold tabular-nums">{formatMoneyShort(stats.availableBalance, cur)}</strong>
              <span className="text-xs font-semibold text-accent">Retirer</span>
            </span>
          </Link>
        </div>
      </Card>

      {/* Ordinateur : 4 statistiques */}
      <div className="hidden grid-cols-2 gap-3.5 lg:grid xl:grid-cols-4">
        <StatCard label="Revenus du mois" value={formatMoneyShort(stats.revenue30d, cur)} trend={stats.revenueTrend} icon={<TrendingUp />} />
        <StatCard label="Ventes" value={formatNumber(stats.sales30d)} trend={stats.salesTrend} icon={<ShoppingBag />} />
        <StatCard label="Visiteurs" value={formatNumber(stats.visitors30d)} trend={stats.visitorsTrend} icon={<Eye />} />
        <StatCard
          label="Solde disponible"
          value={formatMoneyShort(stats.availableBalance, cur)}
          icon={<Wallet />}
          action={
            <Link href="/dashboard/retraits" className="text-xs font-semibold text-brand-2 hover:text-brand">
              Retirer
            </Link>
          }
        />
      </div>

      {/* Ventes : courbe (ordinateur) + 7 derniers jours (partout) */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] lg:gap-6">
        <section aria-labelledby="sales-title" className="hidden flex-col gap-5 lg:flex">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="sales-title" className="text-[17px] font-bold">Vos ventes</h2>
              <p className="text-[13px] text-ink-muted">Sur les 30 derniers jours</p>
              <strong className="mt-3 text-[40px] leading-none font-semibold tabular-nums tracking-[-0.03em]">
                {formatMoney(stats.revenue30d, cur)}
              </strong>
              <span className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-brand-2">
                <span aria-hidden className="size-2 rounded-full bg-accent" />
                +{formatMoneyShort(stats.revenueDelta, cur)} par rapport au mois dernier
              </span>
            </div>
            <Segmented
              ariaLabel="Période"
              defaultValue="30d"
              options={[
                { value: "7d", label: "7 j" },
                { value: "30d", label: "30 j" },
                { value: "3m", label: "3 mois" },
                { value: "12m", label: "12 mois" },
              ]}
            />
          </div>
          <LineChart
            ariaLabel="Évolution des revenus et des visiteurs sur 30 jours"
            series={[
              { label: "Revenus", colorClass: "text-brand", values: revenueSeries },
              { label: "Visiteurs", colorClass: "text-accent", values: visitorsSeries },
            ]}
            xLabels={["6 nov.", "12 nov.", "18 nov.", "24 nov.", "30 nov.", "5 déc."]}
            highlight={{ index: 21, title: "27 nov.", lines: ["32 500 F · 5 ventes", "71 visiteurs"] }}
          />
        </section>

        <Card className="flex flex-col gap-3 lg:gap-4 lg:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-bold tracking-[-0.01em]">7 derniers jours</h2>
              <strong className="text-[22px] leading-none font-bold tabular-nums tracking-[-0.02em] lg:text-[26px]">
                {formatMoneyShort(sales7dTotal, cur)}
              </strong>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Trend value={0.09} />
              <span className="text-[13px] text-ink-muted">{sales7dCount} ventes</span>
            </div>
          </div>
          <WeekBars days={last7Days} className="h-[88px]" />
        </Card>
      </div>

      {/* Téléphone : actions rapides */}
      <div className="grid grid-cols-2 gap-2.5 lg:hidden">
        <Link href={ADD_PRODUCT_HREF} className={buttonClasses({ variant: "secondary", size: "lg", className: "border-0 bg-subtle text-sm" })}>
          <Plus aria-hidden className="text-brand" strokeWidth={2.4} />
          Ajouter un produit
        </Link>
        <Link href="/dashboard/personnaliser" className={buttonClasses({ variant: "secondary", size: "lg", className: "border-0 bg-subtle text-sm" })}>
          <Share2 aria-hidden className="text-brand" />
          Partager
        </Link>
      </div>

      {/* Commandes + produit phare */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
        <section aria-labelledby="orders-title" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="orders-title" className="text-base font-bold lg:text-[17px]">Dernières commandes</h2>
            <label className="hidden h-10 items-center gap-2 rounded-field border border-line-strong px-3 text-ink-muted focus-within:border-brand lg:flex">
              <Search aria-hidden className="size-4" />
              <input
                type="search"
                placeholder="Rechercher"
                aria-label="Rechercher une commande"
                className="w-40 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
              />
            </label>
            <Link href="/dashboard/commandes" className="text-[13px] font-semibold text-brand-2 lg:hidden">
              Tout voir
            </Link>
          </div>

          {/* Téléphone : liste */}
          <ul className="flex flex-col lg:hidden">
            {recentOrders.slice(0, 3).map((o) => (
              <li key={o.number} className="border-b border-subtle last:border-0">
                <Link href={`/dashboard/commandes/${o.number}`} className="flex items-center gap-3 py-3">
                  <span
                    aria-hidden
                    className={
                      o.status === "paid"
                        ? "flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-[13px] font-bold text-brand"
                        : "flex size-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-[13px] font-bold text-ink-soft"
                    }
                  >
                    {o.initials}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{o.customer}</span>
                    <span className="truncate text-xs text-ink-muted">
                      {o.product} · {o.method}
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
                    <th key={h} scope="col" className={`border-b border-line px-2 py-2.5 font-medium ${h === "Montant" ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.number} className="transition-colors hover:bg-sidebar">
                    <td className="border-b border-subtle px-2 py-3 text-ink-muted">#{o.number}</td>
                    <td className="border-b border-subtle px-2 py-3 font-medium">{o.product}</td>
                    <td className="border-b border-subtle px-2 py-3">{o.customer}</td>
                    <td className="border-b border-subtle px-2 py-3">{o.method}</td>
                    <td className="border-b border-subtle px-2 py-3 text-right font-semibold tabular-nums">{formatMoneyShort(o.amount, cur)}</td>
                    <td className="border-b border-subtle px-2 py-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Card variant="subtle" className="hidden flex-col gap-3.5 rounded-[16px] p-[18px] lg:flex">
          <CardHeader title="Produit le plus vendu" description="Ce mois-ci" />
          <div className="flex h-[150px] items-center justify-center rounded-[12px] bg-white text-xs text-ink-muted">
            Couverture du produit
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <strong className="text-[15px] font-semibold">{topProduct.name}</strong>
            <span className="text-[13px] text-ink-soft">{topProduct.sales} ventes</span>
          </div>
          <ButtonLink href="/dashboard/produits" variant="secondary">
            <Share2 aria-hidden />
            Partager le lien
          </ButtonLink>
        </Card>
      </div>
    </div>
  );
}
