import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search, ShoppingBag } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Flag } from "@/components/storefront/flag";
import { NetworkTile } from "@/components/storefront/network-logo";
import { displayOrderStatus, OrderStatusBadge, OrderStatusText } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { DataRow, DataTable, rowLink, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { PillNav } from "@/components/ui/pill-nav";
import { SearchField } from "@/components/ui/search-field";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { storeDates, timeZoneFor, type StoreDates } from "@/lib/dates";
import { formatMoneyShort } from "@/lib/format";
import { countByFilter, listOrders, ORDERS_PER_PAGE, STATUS_FILTERS, type OrderListItem, type StatusFilter } from "@/lib/orders";
import { failureLabel } from "@/lib/payment-failures";
import { findNetwork } from "@/lib/payment-networks";
import { initials } from "@/lib/slug";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { MarkOrdersSeen } from "./mark-seen";

export const metadata: Metadata = { title: "Commandes" };

const PATH = "/dashboard/commandes";

export default function OrdersPage(props: PageProps<"/dashboard/commandes">) {
  return (
    <Page>
      <PageHeader title="Commandes" description="Chaque tentative de paiement, réussie ou non." aside={<LiveRefresh />} />
      <Suspense fallback={<OrdersSkeleton />}>
        <Orders {...props} />
      </Suspense>
    </Page>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Orders({ searchParams }: PageProps<"/dashboard/commandes">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const filter = (STATUS_FILTERS.some((f) => f.key === sp.statut) ? sp.statut : "toutes") as StatusFilter;
  const q = str(sp.q).slice(0, 80);
  const page = Math.max(1, Math.min(1000, Number(str(sp.page)) || 1));

  const supabase = await createClient();
  const [{ items, total }, counts, { data: latest }] = await Promise.all([
    listOrders(store, { filter, q, page }),
    countByFilter(store),
    supabase.from("orders").select("paid_at").eq("store_id", store.id).eq("status", "paid").order("paid_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const pages = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const dates = storeDates(timeZoneFor(store.country));
  const href = (p: { statut?: StatusFilter; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = p.statut ?? filter;
    if (s !== "toutes") params.set("statut", s);
    const query = p.q ?? q;
    if (query) params.set("q", query);
    if (p.page && p.page > 1) params.set("page", String(p.page));
    const qs = params.toString();
    return `${PATH}${qs ? `?${qs}` : ""}`;
  };

  if (counts.toutes === 0) {
    return (
      <EmptyState icon={ShoppingBag} title="Pas encore de commande" action={<ButtonLink href="/dashboard/produits">Voir mes produits</ButtonLink>}>
        Partagez le lien de paiement de vos produits sur WhatsApp et dans vos statuts&nbsp;: chaque commande apparaîtra ici, avec son statut en temps réel.
      </EmptyState>
    );
  }

  return (
    <>
      <MarkOrdersSeen latestPaidAt={latest?.paid_at ?? null} />
      <div className="flex flex-col gap-3 lg:gap-0 lg:rounded-[26px] lg:border lg:border-line-strong lg:bg-white">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:px-[26px] lg:pt-5 lg:pb-3">
          <SearchField
            action={PATH}
            value={q}
            placeholder="Nom, e-mail ou numéro"
            label="Rechercher une commande"
            keep={filter === "toutes" ? undefined : { statut: filter }}
            clearHref={href({ q: "" })}
            className="lg:order-last lg:max-w-[310px] lg:min-w-[240px] lg:flex-1"
          />
          <PillNav
            ariaLabel="Filtrer par statut"
            items={STATUS_FILTERS.map((f) => ({ href: href({ statut: f.key }), label: f.label, active: f.key === filter, count: counts[f.key] }))}
          />
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={q ? Search : ShoppingBag}
            title={q ? "Aucune commande trouvée" : "Aucune commande ici"}
            action={
              <ButtonLink href={PATH} variant="secondary">
                Voir toutes les commandes
              </ButtonLink>
            }
            className="lg:border-0"
          >
            {q ? `Rien ne correspond à «\u00a0${q}\u00a0».` : null}
          </EmptyState>
        ) : (
          <>
            <OrderList items={items} dates={dates} />
            <OrderTable items={items} dates={dates} />
            <Pager page={page} pages={pages} href={(p) => href({ page: p })} className="px-1.5 pt-1 lg:border-t lg:border-line lg:px-[26px] lg:py-4" />
          </>
        )}
      </div>
    </>
  );
}

type RowsProps = { items: OrderListItem[]; dates: StoreDates };

const orderHref = (o: OrderListItem) => `${PATH}/${o.number}`;
const failure = (o: OrderListItem) => (o.status === "failed" ? failureLabel(o.failureCode) : null);

/** Téléphone : une carte par jour. */
function OrderList({ items, dates }: RowsProps) {
  const days = new Map<string, OrderListItem[]>();
  for (const o of items) {
    const day = dates.day(o.createdAt);
    days.set(day, [...(days.get(day) ?? []), o]);
  }
  return (
    <div className="flex flex-col gap-4 pt-1 lg:hidden">
      {[...days].map(([day, orders]) => (
        <section key={day} aria-label={day} className="flex flex-col gap-2">
          <h2 className="px-1.5 text-[13.5px] font-semibold text-ink-soft">{day}</h2>
          <ul className="rounded-card border border-line-strong bg-white px-4">
            {orders.map((o) => (
              <li key={o.id} className="border-t border-line first:border-0">
                <Link href={orderHref(o)} className="pressable flex min-h-[70px] items-center gap-3 py-2.5">
                  <NetworkTile network={findNetwork(o.network)} />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                    <span className="truncate text-[14.5px] font-semibold">{o.customerName ?? o.customerEmail}</span>
                    <span className="truncate text-[13px] text-ink-muted">
                      {dates.hour(o.createdAt)} · {o.product}
                    </span>
                    {failure(o) ? <span className="truncate text-[13px] text-danger">{failure(o)}</span> : null}
                  </span>
                  <span className="flex shrink-0 flex-col items-end leading-[1.4]">
                    <strong className={cn("text-[14.5px] font-semibold tabular-nums", o.status !== "paid" && "text-ink-muted")}>{formatMoneyShort(o.total, o.currency)}</strong>
                    <OrderStatusText status={displayOrderStatus(o.status, o.createdAt)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const COLUMNS: Column[] = [
  { label: "Commande" },
  { label: "Client" },
  { label: "Produit", className: "hidden xl:table-cell" },
  { label: "Paiement" },
  { label: "Montant", right: true },
  { label: "Statut" },
];

function OrderTable({ items, dates }: RowsProps) {
  return (
    <DataTable columns={COLUMNS} className="hidden pb-2 lg:block">
      {items.map((o) => {
        const network = findNetwork(o.network);
        const country = findCountry(o.country);
        return (
          <DataRow key={o.id}>
            <th scope="row" className="text-left font-normal whitespace-nowrap">
              <Link href={orderHref(o)} className={cn("flex flex-col leading-[1.4]", rowLink)}>
                <span className="font-semibold">#{o.number}</span>
                <span className="text-[13px] text-ink-muted">
                  {dates.shortDay(o.createdAt)}, {dates.hour(o.createdAt)}
                </span>
              </Link>
            </th>
            <td className="w-[34%] max-w-0">
              <span className="flex items-center gap-3">
                <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-tint text-[13px] font-bold text-brand min-[1380px]:flex">
                  {initials(o.customerName ?? o.customerEmail)}
                </span>
                <span className="flex min-w-0 flex-col leading-[1.4]">
                  <span className="truncate font-semibold">{o.customerName ?? o.customerEmail}</span>
                  <span className="truncate text-[13px] text-ink-muted xl:hidden">{o.product}</span>
                  {o.customerName ? <span className="hidden truncate text-[13px] text-ink-muted xl:block">{o.customerEmail}</span> : null}
                </span>
              </span>
            </td>
            <td className="hidden w-[28%] max-w-0 xl:table-cell">
              <span className="line-clamp-2 leading-[1.4]">{o.product}</span>
            </td>
            <td>
              <span className="flex items-center gap-[11px]">
                <NetworkTile network={network} size={36} />
                <span className="flex flex-col leading-[1.4] whitespace-nowrap">
                  <span className="font-medium">{network?.label ?? "Pas choisi"}</span>
                  {country ? (
                    <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                      <Flag code={country.code} className="h-[11px] w-[17px] rounded-[2px]" />
                      {country.name}
                    </span>
                  ) : null}
                </span>
              </span>
            </td>
            <td className={cn("text-right font-semibold whitespace-nowrap tabular-nums", o.status !== "paid" && "text-ink-muted")}>{formatMoneyShort(o.total, o.currency)}</td>
            <td>
              <span className="flex flex-col items-start gap-1">
                <OrderStatusBadge status={displayOrderStatus(o.status, o.createdAt)} />
                {failure(o) ? <span className="max-w-[150px] pl-1 text-[12.5px] leading-[1.3] text-danger">{failure(o)}</span> : null}
              </span>
            </td>
          </DataRow>
        );
      })}
    </DataTable>
  );
}

function OrdersSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="h-12 rounded-full border border-line-strong bg-white lg:hidden" />
      <div className="flex gap-1.5 overflow-hidden lg:hidden">
        {[104, 96, 116, 108].map((w) => (
          <div key={w} className="h-10 shrink-0 rounded-full border border-line-strong bg-white" style={{ width: w }} />
        ))}
      </div>
      <SkeletonCard className="h-[460px]" />
    </div>
  );
}
