import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Search, ShoppingBag } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { displayOrderStatus, OrderStatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { countByFilter, listOrders, ORDERS_PER_PAGE, STATUS_FILTERS, type OrderListItem, type StatusFilter } from "@/lib/orders";
import { failureLabel } from "@/lib/payment-failures";
import { findNetwork } from "@/lib/payment-networks";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { MarkOrdersSeen } from "./mark-seen";

export const metadata: Metadata = { title: "Commandes" };

export default function OrdersPage(props: PageProps<"/dashboard/commandes">) {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:px-8 lg:py-8">
      <h1 className="flex items-center gap-3 text-[22px] font-bold tracking-[-0.02em]">
        Commandes
        <LiveRefresh />
      </h1>
      <Suspense fallback={<OrdersSkeleton />}>
        <Orders {...props} />
      </Suspense>
    </div>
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
  const tz = timeZoneFor(store.country);
  const href = (p: { statut?: StatusFilter; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = p.statut ?? filter;
    if (s !== "toutes") params.set("statut", s);
    const query = p.q ?? q;
    if (query) params.set("q", query);
    if (p.page && p.page > 1) params.set("page", String(p.page));
    const qs = params.toString();
    return `/dashboard/commandes${qs ? `?${qs}` : ""}`;
  };

  if (counts.toutes === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
          <ShoppingBag aria-hidden className="size-6" strokeWidth={1.8} />
        </span>
        <strong className="text-base font-semibold">Pas encore de commande</strong>
        <p className="max-w-[360px] text-sm text-ink-muted">
          Partagez le lien de paiement de vos produits sur WhatsApp et dans vos statuts : chaque commande apparaîtra ici, avec son
          statut en temps réel.
        </p>
        <Link href="/dashboard/produits" className="mt-1 text-sm font-semibold text-brand-2 hover:text-brand">
          Voir mes produits
        </Link>
      </div>
    );
  }

  return (
    <>
      <MarkOrdersSeen latestPaidAt={latest?.paid_at ?? null} />
      {/* Onglets de statut */}
      <nav aria-label="Filtrer par statut" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {STATUS_FILTERS.map((f) => {
          const active = f.key === filter;
          return (
            <Link
              key={f.key}
              href={href({ statut: f.key, page: 1 })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "pressable flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold",
                active ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink-soft hover:bg-sidebar",
              )}
            >
              {f.label}
              <span className={cn("tabular-nums", active ? "text-white/70" : "text-ink-muted")}>{counts[f.key]}</span>
            </Link>
          );
        })}
      </nav>

      {/* Recherche */}
      <form action="/dashboard/commandes" className="relative">
        {filter !== "toutes" ? <input type="hidden" name="statut" value={filter} /> : null}
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nom, e-mail ou n° de commande"
          aria-label="Rechercher une commande"
          className="h-11 w-full rounded-field border border-line-strong bg-white pr-3 pl-10 text-base placeholder:text-ink-muted focus:border-brand focus:outline-none"
        />
      </form>

      {items.length === 0 ? (
        <div className="rounded-panel border border-dashed border-line-strong px-6 py-10 text-center text-sm text-ink-muted">
          Aucune commande ne correspond.{" "}
          <Link href="/dashboard/commandes" className="font-semibold text-brand-2">
            Tout afficher
          </Link>
        </div>
      ) : (
        <>
          {/* Téléphone */}
          <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong lg:hidden">
            {items.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/commandes/${o.number}`} className="pressable flex items-center gap-3 px-3 py-3">
                  <PaymentMark order={o} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{o.customerName ?? o.customerEmail}</span>
                    <span className="truncate text-xs text-ink-muted">
                      {o.product} · {when(o.createdAt, tz)}
                    </span>
                    {o.status === "failed" && o.failureCode ? (
                      <span className="truncate text-xs font-medium text-danger">{failureLabel(o.failureCode)}</span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <strong className={cn("text-sm font-bold tabular-nums", o.status !== "paid" && "text-ink-muted")}>
                      {formatMoney(o.total, o.currency)}
                    </strong>
                    <OrderStatusBadge status={displayOrderStatus(o.status, o.createdAt)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Ordinateur */}
          <div className="hidden overflow-hidden rounded-card border border-line-strong lg:block">
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-sidebar text-left text-ink-muted">
                <tr>
                  {["N°", "Date", "Client", "Produit", "Paiement", "Montant", "Statut"].map((h) => (
                    <th key={h} scope="col" className={cn("px-3 py-2.5 font-medium", h === "Montant" && "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((o) => {
                  const net = findNetwork(o.network);
                  return (
                    <tr key={o.id} className="relative border-t border-line hover:bg-sidebar">
                      <td className="px-3 py-3 font-semibold tabular-nums">
                        {/* Toute la ligne est cliquable. */}
                        <Link href={`/dashboard/commandes/${o.number}`} className="after:absolute after:inset-0">
                          #{o.number}
                        </Link>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{when(o.createdAt, tz)}</td>
                      <td className="max-w-[200px] px-3 py-3">
                        <span className="block truncate font-medium">{o.customerName ?? "—"}</span>
                        <span className="block truncate text-xs text-ink-muted">{o.customerEmail}</span>
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-3">{o.product}</td>
                      <td className="px-3 py-3">
                        {net ? (
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            <NetworkLogo network={net} size={20} />
                            {net.label}
                          </span>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">{formatMoney(o.total, o.currency)}</td>
                      <td className="px-3 py-3">
                        <span className="flex flex-col items-start gap-1">
                          <OrderStatusBadge status={displayOrderStatus(o.status, o.createdAt)} />
                          {o.status === "failed" && o.failureCode ? (
                            <span className="text-xs text-danger">{failureLabel(o.failureCode)}</span>
                          ) : null}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pages > 1 ? (
            <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
              <PageLink href={page > 1 ? href({ page: page - 1 }) : null}>
                <ChevronLeft aria-hidden className="size-4" /> Précédent
              </PageLink>
              <span className="text-ink-muted tabular-nums">
                Page {page} sur {pages}
              </span>
              <PageLink href={page < pages ? href({ page: page + 1 }) : null}>
                Suivant <ChevronRight aria-hidden className="size-4" />
              </PageLink>
            </nav>
          ) : null}
        </>
      )}
    </>
  );
}

function PaymentMark({ order }: { order: OrderListItem }) {
  const net = findNetwork(order.network);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white">
      {net ? <NetworkLogo network={net} size={22} /> : <ShoppingBag aria-hidden className="size-4 text-ink-muted" />}
    </span>
  );
}

function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const cls = "flex h-10 items-center gap-1 rounded-field border border-line-strong px-3 font-semibold";
  return href ? (
    <Link href={href} className={cn(cls, "pressable bg-white hover:bg-sidebar")}>
      {children}
    </Link>
  ) : (
    <span className={cn(cls, "text-ink-muted opacity-50")} aria-disabled>
      {children}
    </span>
  );
}

function when(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    .format(new Date(iso))
    .replace(/ /g, " ");
}

function OrdersSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-9 w-24 rounded-full bg-subtle" />
        ))}
      </div>
      <div className="h-11 rounded-field bg-subtle" />
      <div className="h-[360px] rounded-card bg-subtle" />
    </div>
  );
}
