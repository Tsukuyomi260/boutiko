import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpFromLine, Bell, CircleAlert, ShoppingBag } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { cn } from "@/lib/cn";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { failureLabel } from "@/lib/payment-failures";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { SeenMarker } from "./seen-marker";

export const metadata: Metadata = { title: "Notifications" };

type Item = { id: string; at: string; kind: "sale" | "failed" | "payout"; title: string; detail: string; href: string };

const PAYOUT_LABEL: Record<string, string> = {
  requested: "Retrait demandé",
  approved: "Retrait validé",
  processing: "Retrait en cours d'envoi",
  paid: "Retrait envoyé",
  rejected: "Retrait refusé",
  canceled: "Retrait annulé",
};

/** Date ISO d'il y a n jours (requête : 30 derniers jours). */
function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();
}

export default function NotificationsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-5 sm:px-6 lg:py-8">
      <h1 className="flex items-center gap-3 text-[22px] font-bold tracking-[-0.02em]">
        Notifications
        <LiveRefresh />
      </h1>
      <Suspense fallback={<div aria-hidden className="h-[360px] rounded-card bg-subtle" />}>
        <Feed />
      </Suspense>
    </div>
  );
}

async function Feed() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const since = daysAgo(30);
  const [sales, failures, payouts] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, total_amount, currency, paid_at, customers(full_name, email), order_items(product_name)")
      .eq("store_id", store.id)
      .eq("status", "paid")
      .gte("paid_at", since)
      .order("paid_at", { ascending: false })
      .limit(40),
    supabase
      .from("payments")
      .select("id, failure_code, amount, currency, created_at, orders!inner(number, customers(full_name, email))")
      .eq("store_id", store.id)
      .eq("status", "failed")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.from("payouts").select("id, amount, currency, status, updated_at").eq("store_id", store.id).gte("updated_at", since).order("updated_at", { ascending: false }).limit(20),
  ]);

  type Customer = { full_name: string | null; email: string } | null;
  const items: Item[] = [
    ...(sales.data ?? []).map((o) => {
      const c = o.customers as unknown as Customer;
      const products = (o.order_items as unknown as { product_name: string }[]) ?? [];
      return {
        id: `s-${o.id}`,
        at: o.paid_at as string,
        kind: "sale" as const,
        title: `Nouvelle vente · ${formatMoney(Number(o.total_amount), o.currency)}`,
        detail: `${c?.full_name ?? c?.email ?? "Client"} a acheté ${products[0]?.product_name ?? "un produit"}`,
        href: `/dashboard/commandes/${o.number}`,
      };
    }),
    ...(failures.data ?? []).map((p) => {
      const o = p.orders as unknown as { number: number; customers: Customer };
      return {
        id: `f-${p.id}`,
        at: p.created_at,
        kind: "failed" as const,
        title: `Paiement échoué · ${failureLabel(p.failure_code) ?? "motif inconnu"}`,
        detail: `${o.customers?.full_name ?? o.customers?.email ?? "Client"} · ${formatMoney(Number(p.amount), p.currency)}`,
        href: `/dashboard/commandes/${o.number}`,
      };
    }),
    ...(payouts.data ?? []).map((p) => ({
      id: `p-${p.id}-${p.status}`,
      at: p.updated_at,
      kind: "payout" as const,
      title: `${PAYOUT_LABEL[p.status] ?? "Retrait"} · ${formatMoney(Number(p.amount), p.currency)}`,
      detail: p.status === "paid" ? "L'argent a été envoyé sur votre compte." : p.status === "rejected" ? "Le montant est revenu sur votre solde." : "Suivi dans Retraits.",
      href: "/dashboard/retraits",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const tz = timeZoneFor(store.country);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(/ /g, " ");

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
          <Bell aria-hidden className="size-6" strokeWidth={1.8} />
        </span>
        <strong className="text-base font-semibold">Rien de neuf pour l&apos;instant</strong>
        <p className="max-w-[340px] text-sm text-ink-muted">Ventes, paiements échoués et retraits des 30 derniers jours s&apos;afficheront ici.</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
      {items.map((i) => {
        const Icon = i.kind === "sale" ? ShoppingBag : i.kind === "failed" ? CircleAlert : ArrowUpFromLine;
        return (
          <li key={i.id}>
            <Link href={i.href} className="pressable flex items-center gap-3 px-3 py-3 hover:bg-sidebar" data-at={i.at}>
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full",
                  i.kind === "sale" ? "bg-tint text-brand" : i.kind === "failed" ? "bg-danger-bg text-danger" : "bg-subtle text-ink-soft",
                )}
              >
                <Icon aria-hidden className="size-[18px]" strokeWidth={2} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{i.title}</span>
                <span className="truncate text-xs text-ink-muted">{i.detail}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-xs text-ink-muted">{fmt(i.at)}</span>
                <span data-new-dot hidden className="size-2 rounded-full bg-accent" />
              </span>
            </Link>
          </li>
        );
      })}
      <SeenMarker latest={items[0].at} />
    </ul>
  );
}
