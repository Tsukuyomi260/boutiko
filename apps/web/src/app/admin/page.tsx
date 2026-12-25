import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Check, ChevronRight, Package } from "lucide-react";
import { balanceSize } from "@/components/dashboard/balance-card";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Page, PageHeader } from "@/components/dashboard/page";
import { NetworkTile } from "@/components/storefront/network-logo";
import { Amount } from "@/components/ui/amount";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { BagWatermark } from "@/components/ui/logo";
import { StatCard } from "@/components/ui/stat-card";
import { adminDates, getOverview, hasOtherCurrencies, listAdminPayouts, listAdminProducts, openPayouts, type Overview } from "@/lib/admin-data";
import { cn } from "@/lib/cn";
import { formatMoney, formatMoneyShort, formatNumber, plural } from "@/lib/format";
import { findNetwork } from "@/lib/payment-networks";
import { ProductLines } from "./produits/product-review";
import { toReviewItem } from "./produits/review-item";

/** Tous les totaux sont en francs CFA. */
const CURRENCY = "XOF";
/** Lignes affichées dans chaque liste. */
const SHOWN = 4;

export default function AdminHome() {
  return (
    <Page>
      <PageHeader title="Vue d'ensemble" aside={<LiveRefresh seconds={30} />} bell={false} />
      <Suspense fallback={<OverviewSkeleton />}>
        <Content />
      </Suspense>
    </Page>
  );
}

async function Content() {
  const [overview, mixed, payouts, products] = await Promise.all([
    getOverview(),
    hasOtherCurrencies(),
    listAdminPayouts(),
    listAdminProducts({ status: "published", limit: SHOWN }),
  ]);
  const o = overview;
  const open = openPayouts(payouts);
  const dates = adminDates();

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-4">
        <EarningsCard overview={o} className="col-span-2 lg:col-span-1 lg:row-span-2" />
        <StatCard label="Aujourd'hui" value={<Amount value={o.gmv_today} currency={CURRENCY} short />} note={plural(o.sales_today, "vente")} />
        <StatCard label="30 derniers jours" value={<Amount value={o.gmv_30} currency={CURRENCY} short />} note={`${formatMoneyShort(o.commission_30, CURRENCY)} de commissions`} />
        <StatCard label="Depuis l'ouverture" value={<Amount value={o.gmv} currency={CURRENCY} short />} note={plural(o.sales, "vente")} />
        <StatCard label="Boutiques" value={formatNumber(o.stores)} note={`${formatNumber(o.stores_active)} ${o.stores_active > 1 ? "ont" : "a"} vendu sur 30 jours`} />
      </div>
      {mixed ? <p className="px-1.5 text-sm text-pretty text-ink-muted">Ces totaux additionnent toutes les devises sans les convertir&nbsp;: 1&nbsp;franc guinéen y compte comme 1&nbsp;F&nbsp;CFA.</p> : null}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        <ListCard id="retraits" title="Retraits à traiter" note={`Les vendeurs ont ${formatMoney(o.sellers_balance, CURRENCY)} sur leurs soldes.`} href="/admin/retraits" all="Tous les retraits">
          {open.length === 0 ? (
            <EmptyState bare icon={Check} title="Rien à traiter" />
          ) : (
            <ul>
              {open.slice(0, SHOWN).map((p) => (
                <li key={p.id} className="border-t border-line first:border-0">
                  <Link href="/admin/retraits" className="pressable flex min-h-[68px] items-center gap-3 py-2.5">
                    <NetworkTile network={findNetwork(p.account?.network)} size={44} />
                    <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                      <span className="truncate text-[14.5px] font-semibold">{p.storeName}</span>
                      <span className="truncate text-[13px] text-ink-muted">{dates.shortDay(p.createdAt)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end leading-[1.4]">
                      <strong className="text-[14.5px] font-semibold tabular-nums">{formatMoneyShort(p.amount, p.currency)}</strong>
                      <span className={cn("text-[12.5px] font-semibold", p.status === "requested" ? "text-warning" : "text-brand")}>{p.status === "requested" ? "À vérifier" : "À envoyer"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ListCard>

        <ListCard id="nouveautes" title="Derniers produits en ligne" note="Touchez un produit pour voir ce qu'il contient." href="/admin/produits" all="Tous les produits">
          {products.length === 0 ? <EmptyState bare icon={Package} title="Aucun produit en ligne" /> : <ProductLines products={products.map((p) => toReviewItem(p, dates))} />}
        </ListCard>
      </div>
    </div>
  );
}

/** Ce que Boutiko garde vraiment : ses commissions, moins ce que prennent SasPay et Money Fusion. */
function EarningsCard({ overview: o, className }: { overview: Overview; className?: string }) {
  const net = o.commission - o.provider_fees;
  return (
    <section
      aria-labelledby="gain"
      className={cn("relative flex flex-col justify-between gap-6 overflow-hidden rounded-[28px] bg-brand p-5 text-white lg:rounded-panel lg:px-7 lg:py-[26px]", className)}
    >
      <BagWatermark className="-top-6 -right-[34px] size-[186px] lg:-top-[22px] lg:-right-[84px] lg:size-80" />
      <div className="relative flex flex-col gap-px lg:gap-1">
        <h2 id="gain" className="text-sm font-medium text-on-brand lg:text-[15px]">
          Gain de Boutiko
        </h2>
        <strong className={cn("leading-[1.15] font-medium tracking-[-0.035em]", balanceSize(formatNumber(net)))}>
          <Amount value={net} currency={CURRENCY} />
        </strong>
        <p className="text-sm text-on-brand">Depuis l&apos;ouverture, frais de paiement déduits.</p>
      </div>
      <dl className="relative grid grid-cols-2 gap-4 border-t border-white/20 pt-4">
        {[
          { label: "Commissions", value: o.commission },
          { label: "Frais de paiement", value: -o.provider_fees },
        ].map((c) => (
          <div key={c.label} className="flex flex-col-reverse">
            <dt className="text-[13.5px] text-on-brand">{c.label}</dt>
            <dd className="text-lg leading-[1.35] font-semibold tracking-[-0.02em]">{formatMoneyShort(c.value, CURRENCY)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type ListCardProps = { id: string; title: string; note: string; href: string; /** Lu par les lecteurs d'écran à la place de « Tout voir ». */ all: string; children: ReactNode };

function ListCard({ id, title, note, href, all, children }: ListCardProps) {
  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col gap-2 pb-2 lg:pb-3">
      <CardHeader
        id={id}
        title={title}
        description={note}
        action={
          <Link
            href={href}
            aria-label={all}
            className="pressable -my-1.5 flex h-11 items-center gap-1.5 rounded-full text-sm font-semibold text-brand lg:my-0 lg:h-10 lg:border lg:border-line-strong lg:pr-3 lg:pl-4 lg:text-ink lg:hover:bg-line"
          >
            Tout voir
            <ChevronRight aria-hidden className="hidden size-4 lg:block" strokeWidth={2.2} />
          </Link>
        }
      />
      {children}
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-4">
        <div className="col-span-2 h-[222px] rounded-[28px] bg-brand/90 lg:col-span-1 lg:row-span-2 lg:h-auto lg:rounded-panel" />
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} className="h-[113px] lg:h-[142px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        <SkeletonCard className="h-[340px]" />
        <SkeletonCard className="h-[340px]" />
      </div>
    </div>
  );
}
