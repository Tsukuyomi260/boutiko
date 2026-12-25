import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Clock, Wallet, type LucideIcon } from "lucide-react";
import { BalanceCard } from "@/components/dashboard/balance-card";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { MoneyTabs } from "@/components/dashboard/money-tabs";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Card, CardHeader } from "@/components/ui/card";
import { DataRow, DataTable, rowLink, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { cn } from "@/lib/cn";
import { storeDates, timeZoneFor, type StoreDates } from "@/lib/dates";
import { formatMoneyShort } from "@/lib/format";
import { findNetwork } from "@/lib/payment-networks";
import type { PayoutStatus } from "@/lib/payouts";
import { withDial } from "@/lib/phone";
import { getMyStore } from "@/lib/store";
import { getBalance, getSentTotal, listMovements, MOVEMENTS_MAX, MOVEMENTS_PER_PAGE, type Movement } from "@/lib/wallet";

export const metadata: Metadata = { title: "Portefeuille" };

const PATH = "/dashboard/portefeuille";

export default function WalletPage(props: PageProps<"/dashboard/portefeuille">) {
  return (
    <Page>
      <PageHeader title="Portefeuille" description="L'argent de vos ventes, commission déduite." aside={<LiveRefresh />} />
      <MoneyTabs active="solde" />
      <Suspense fallback={<WalletSkeleton />}>
        <WalletContent {...props} />
      </Suspense>
    </Page>
  );
}

async function WalletContent({ searchParams }: PageProps<"/dashboard/portefeuille">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const page = Math.max(1, Math.min(MOVEMENTS_MAX / MOVEMENTS_PER_PAGE, Math.floor(Number(sp.page)) || 1));
  const [balance, sent, movements] = await Promise.all([getBalance(store), getSentTotal(store), listMovements(store, page)]);
  const dates = storeDates(timeZoneFor(store.country));

  return (
    <>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <BalanceCard available={balance.available} pending={balance.pending} currency={store.currency} started={movements.total > 0} />
        <Card as="section" aria-label="Retraits" className="flex flex-col divide-y divide-line py-1 lg:py-2">
          <Total
            icon={Clock}
            label="En cours de retrait"
            note={balance.reserved > 0 ? "Mis de côté, envoyé après vérification." : "Aucune demande en cours."}
            amount={formatMoneyShort(balance.reserved, store.currency)}
          />
          <Total
            icon={Check}
            label="Déjà envoyé"
            note={sent.lastAt ? `Dernier envoi\u00a0: ${dates.shortDay(sent.lastAt).toLowerCase()}` : "Aucun envoi pour le moment."}
            amount={formatMoneyShort(sent.total, store.currency)}
          />
        </Card>
      </div>
      <Movements items={movements.items} total={movements.total} page={page} currency={store.currency} dates={dates} />
    </>
  );
}

function Total({ icon: Icon, label, note, amount }: { icon: LucideIcon; label: string; note: string; amount: string }) {
  return (
    <div className="flex flex-1 items-center gap-3.5 py-3.5 lg:py-[18px]">
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-brand">
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <strong className="text-[17px] font-semibold tracking-[-0.02em] whitespace-nowrap lg:text-lg">{amount}</strong>
        <span className="w-full text-sm text-ink-muted">{note}</span>
      </div>
    </div>
  );
}

/* ——— Mouvements ——— */

const PAYOUT_TITLE: Record<PayoutStatus, string> = {
  requested: "Retrait en vérification",
  approved: "Retrait validé",
  processing: "Retrait en cours d'envoi",
  paid: "Retrait envoyé",
  rejected: "Retrait refusé",
  canceled: "Retrait annulé",
};

/** Ce qui s'affiche pour un mouvement : titre, précision, page liée. */
function describe({ kind, order, payout }: Movement): { title: string; detail: string | null; more?: string | null; href?: string } {
  const account = payout?.account;
  const network = findNetwork(account?.network)?.label;
  switch (kind) {
    case "sale":
    case "refund":
      return {
        title: `${kind === "sale" ? "Vente" : "Remboursement"}${order ? ` #${order.number}` : ""}`,
        detail: order?.product ?? null,
        more: order?.customer,
        href: order ? `/dashboard/commandes/${order.number}` : undefined,
      };
    case "payout":
      return { title: payout ? PAYOUT_TITLE[payout.status] : "Retrait", detail: network ?? null, more: account ? withDial(account.phone, account.country) : null, href: "/dashboard/retraits" };
    case "returned":
      return { title: "Montant rendu", detail: payout?.status === "canceled" ? "Retrait annulé" : "Retrait refusé", href: "/dashboard/retraits" };
    default:
      return { title: "Ajustement", detail: null };
  }
}

type RowsProps = { items: Movement[]; currency: string; dates: StoreDates };

function Movements({ total, page, ...rows }: RowsProps & { total: number; page: number }) {
  if (total === 0)
    return (
      <EmptyState icon={Wallet} title="Pas encore de mouvement">
        Chaque vente et chaque retrait s&apos;affichera ici, avec sa date et son montant.
      </EmptyState>
    );
  const pages = Math.ceil(total / MOVEMENTS_PER_PAGE);
  return (
    <section aria-labelledby="mouvements" className="flex flex-col gap-3 pt-2 lg:gap-0 lg:rounded-[26px] lg:border lg:border-line-strong lg:bg-white lg:pt-0">
      <CardHeader id="mouvements" title="Mouvements" className="px-1.5 lg:px-[26px] lg:pt-[22px] lg:pb-2" />
      <MovementList {...rows} />
      <MovementTable {...rows} />
      <Pager page={page} pages={pages} href={(p) => (p > 1 ? `${PATH}?page=${p}` : PATH)} className="px-1.5 pt-1 lg:border-t lg:border-line lg:px-[26px] lg:py-4" />
      {total >= MOVEMENTS_MAX && page === pages ? (
        <p className="px-1.5 text-sm text-ink-muted lg:px-[26px] lg:pb-5">
          Seuls les {MOVEMENTS_MAX} derniers mouvements sont affichés. Vos ventes plus anciennes sont dans{" "}
          <Link href="/dashboard/commandes?statut=payees" className="font-semibold text-brand hover:underline">
            Commandes
          </Link>
          .
        </p>
      ) : null}
    </section>
  );
}

/** Flèche vers le bas : l'argent arrive. Vers le haut : il part. */
function Direction({ incoming, className }: { incoming: boolean; className?: string }) {
  const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", incoming ? "bg-tint text-brand" : "bg-subtle text-ink-soft", className)}>
      <Icon className="size-[19px]" strokeWidth={2.1} />
    </span>
  );
}

function Signed({ amount, currency }: { amount: number; currency: string }) {
  return (
    <strong className={cn("font-semibold whitespace-nowrap tabular-nums", amount > 0 && "text-success")}>
      {amount > 0 ? "+" : "−"}
      {"\u00a0"}
      {formatMoneyShort(Math.abs(amount), currency)}
    </strong>
  );
}

/** Téléphone : une carte par jour. */
function MovementList({ items, currency, dates }: RowsProps) {
  const days = new Map<string, Movement[]>();
  for (const m of items) {
    const day = dates.day(m.createdAt);
    days.set(day, [...(days.get(day) ?? []), m]);
  }
  return (
    <div className="flex flex-col gap-4 lg:hidden">
      {[...days].map(([day, movements]) => (
        <section key={day} aria-label={day} className="flex flex-col gap-2">
          <h3 className="px-1.5 text-[13.5px] font-semibold text-ink-soft">{day}</h3>
          <ul className="rounded-card border border-line-strong bg-white px-4">
            {movements.map((m) => {
              const { title, detail, href } = describe(m);
              const content = (
                <>
                  <Direction incoming={m.amount > 0} />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                    <span className="truncate text-[14.5px] font-semibold">{title}</span>
                    {detail ? <span className="truncate text-[13px] text-ink-muted">{detail}</span> : null}
                  </span>
                  <span className="flex shrink-0 flex-col items-end text-[14.5px] leading-[1.4]">
                    <Signed amount={m.amount} currency={currency} />
                    <span className="text-[13px] text-ink-muted">{dates.hour(m.createdAt)}</span>
                  </span>
                </>
              );
              const row = "flex min-h-[66px] items-center gap-3 py-2";
              return (
                <li key={m.id} className="border-t border-line first:border-0">
                  {href ? (
                    <Link href={href} className={cn("pressable", row)}>
                      {content}
                    </Link>
                  ) : (
                    <div className={row}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const COLUMNS: Column[] = [{ label: "Mouvement" }, { label: "Détail" }, { label: "Date" }, { label: "Montant", right: true }];

function MovementTable({ items, currency, dates }: RowsProps) {
  return (
    <DataTable columns={COLUMNS} className="hidden pb-2 lg:block">
      {items.map((m) => {
        const { title, detail, more, href } = describe(m);
        return (
          <DataRow key={m.id}>
            <th scope="row" className="text-left font-semibold whitespace-nowrap">
              {href ? (
                <Link href={href} className={cn("flex items-center gap-3", rowLink)}>
                  <Direction incoming={m.amount > 0} />
                  {title}
                </Link>
              ) : (
                <span className="flex items-center gap-3">
                  <Direction incoming={m.amount > 0} />
                  {title}
                </span>
              )}
            </th>
            <td className="w-[46%] max-w-0">
              <span className="flex flex-col leading-[1.4]">
                {detail ? <span className="truncate">{detail}</span> : null}
                {more ? <span className="truncate text-[13px] text-ink-muted">{more}</span> : null}
              </span>
            </td>
            <td className="whitespace-nowrap text-ink-muted">
              {dates.shortDay(m.createdAt)}, {dates.hour(m.createdAt)}
            </td>
            <td className="text-right">
              <Signed amount={m.amount} currency={currency} />
            </td>
          </DataRow>
        );
      })}
    </DataTable>
  );
}

function WalletSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="h-[178px] rounded-[28px] bg-brand lg:h-[226px] lg:rounded-panel" />
        <SkeletonCard className="h-[156px] lg:h-auto" />
      </div>
      <SkeletonCard className="h-[460px]" />
    </div>
  );
}
