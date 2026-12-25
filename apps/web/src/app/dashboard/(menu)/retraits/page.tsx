import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowUpFromLine, Hourglass } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { MoneyTabs } from "@/components/dashboard/money-tabs";
import { Page, PageHeader } from "@/components/dashboard/page";
import { NetworkTile } from "@/components/storefront/network-logo";
import { PayoutStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { storeDates, timeZoneFor, type StoreDates } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { findNetwork } from "@/lib/payment-networks";
import { minPayout } from "@/lib/payouts";
import { withDial } from "@/lib/phone";
import { getMyStore } from "@/lib/store";
import { getBalance, knownAccounts, listPayouts, type Payout } from "@/lib/wallet";
import { CancelPayoutButton } from "./cancel-button";
import { PayoutForm } from "./payout-form";

export const metadata: Metadata = { title: "Retraits" };

export default function PayoutsPage() {
  return (
    <Page>
      <PageHeader title="Retraits" description="De votre solde vers votre Mobile Money." />
      <MoneyTabs active="retraits" />
      <Suspense fallback={<PayoutsSkeleton />}>
        <Payouts />
      </Suspense>
      <LiveRefresh hidden seconds={60} />
    </Page>
  );
}

/** Téléphone : la demande puis l'historique. Ordinateur : la demande à droite. */
const GRID = "grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,370px)] lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_410px]";

async function Payouts() {
  const store = await getMyStore();
  if (!store) return null;
  const [balance, payouts] = await Promise.all([getBalance(store), listPayouts(store)]);
  const { currency } = store;
  const min = formatMoney(minPayout(currency), currency);
  const canWithdraw = balance.available >= minPayout(currency);

  if (!canWithdraw && payouts.length === 0)
    return (
      <EmptyState icon={ArrowUpFromLine} title={`Retrait possible dès ${min}`} action={<ButtonLink href="/dashboard/produits">Voir mes produits</ButtonLink>}>
        {balance.available > 0 ? `Vous avez ${formatMoney(balance.available, currency)} pour le moment. ` : ""}
        L&apos;argent de vos ventes arrive sur votre solde, et vous l&apos;envoyez ici sur votre compte Mobile Money.
      </EmptyState>
    );

  return (
    <div className={GRID}>
      <Card as="section" aria-labelledby="nouveau-retrait" className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
        <CardHeader id="nouveau-retrait" title="Nouveau retrait" />
        <dl className="flex flex-col gap-1.5 rounded-[20px] bg-tint px-[18px] py-3.5 text-[15px]">
          <Line label="Solde disponible" value={formatMoney(balance.available, currency)} strong />
          {balance.reserved > 0 ? <Line label="En cours de retrait" value={formatMoney(balance.reserved, currency)} /> : null}
        </dl>
        {canWithdraw ? (
          <PayoutForm available={balance.available} currency={currency} accounts={knownAccounts(payouts)} country={store.country} />
        ) : (
          <p className="flex items-center gap-3 text-[15px] text-pretty text-ink-soft">
            <Hourglass aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={1.9} />
            Prochain retrait possible dès {min} de solde disponible.
          </p>
        )}
      </Card>

      <Card as="section" aria-labelledby="historique" className="flex flex-col gap-2 pb-1 lg:col-start-1 lg:row-start-1 lg:pb-2">
        <CardHeader id="historique" title="Historique" />
        {payouts.length === 0 ? (
          <EmptyState bare icon={ArrowUpFromLine} title="Aucun retrait pour le moment">
            Vos demandes s&apos;afficheront ici, avec leur avancement.
          </EmptyState>
        ) : (
          <ul>
            {payouts.map((p) => (
              <PayoutRow key={p.id} payout={p} dates={storeDates(timeZoneFor(store.country))} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className={cn(strong ? "font-semibold" : "text-ink-soft")}>{label}</dt>
      <dd className={cn("whitespace-nowrap", strong ? "text-[19px] font-semibold tracking-[-0.02em]" : "text-ink-soft")}>{value}</dd>
    </div>
  );
}

function PayoutRow({ payout: p, dates }: { payout: Payout; dates: StoreDates }) {
  const network = findNetwork(p.account?.network);
  const amount = formatMoney(p.amount, p.currency);
  const at = p.paidAt ?? p.createdAt;
  const muted = p.status === "rejected" || p.status === "canceled";
  return (
    <li className="flex gap-3 border-t border-line py-3.5 first:border-0 lg:py-4">
      <NetworkTile network={network} size={42} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-col leading-[1.45]">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <strong className={cn("text-base font-semibold tracking-[-0.01em]", muted && "text-ink-muted")}>{amount}</strong>
            <PayoutStatusBadge status={p.status} />
          </div>
          <span className="text-sm text-ink-muted">{p.account ? withDial(p.account.phone, p.account.country) : "Mobile Money"}</span>
          <span className="text-sm text-ink-muted">
            {dates.shortDay(at)}, {dates.hour(at)}
          </span>
        </div>
        {p.status === "requested" ? <CancelPayoutButton id={p.id} amount={amount} /> : null}
        {p.status === "rejected" ? (
          <p className="text-sm text-pretty text-danger">
            {p.rejectionReason ? `${p.rejectionReason.replace(/[.\s]+$/, "")}. ` : ""}
            <span className="text-ink-muted">Le montant est revenu sur votre solde.</span>
          </p>
        ) : null}
      </div>
    </li>
  );
}

function PayoutsSkeleton() {
  return (
    <div aria-hidden className={GRID}>
      <SkeletonCard className="h-[460px] lg:col-start-2 lg:row-start-1" />
      <SkeletonCard className="h-[320px] lg:col-start-1 lg:row-start-1" />
    </div>
  );
}
