import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { Flag } from "@/components/storefront/flag";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { Badge, displayOrderStatus, OrderStatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { getOrder, type OrderDetail } from "@/lib/orders";
import { failureLabel } from "@/lib/payment-failures";
import { findNetwork } from "@/lib/payment-networks";
import { getMyStore } from "@/lib/store";
import { ResendAccessButton } from "../resend-button";

export const metadata: Metadata = { title: "Commande" };

const PAYMENT_STATUS: Record<OrderDetail["payments"][number]["status"], { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  succeeded: { label: "Réussi", tone: "success" },
  pending: { label: "En cours", tone: "warning" },
  failed: { label: "Échoué", tone: "danger" },
  canceled: { label: "Annulé", tone: "neutral" },
  refunded: { label: "Remboursé", tone: "neutral" },
};

export default function OrderPage({ params }: PageProps<"/dashboard/commandes/[number]">) {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <Link
        href="/dashboard/commandes"
        className="pressable -ml-1 flex w-fit items-center gap-1.5 rounded-field px-1 py-1 text-sm font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2.2} />
        Commandes
      </Link>
      <Suspense fallback={<div aria-hidden className="h-[420px] rounded-panel bg-subtle" />}>
        <Order params={params} />
      </Suspense>
    </div>
  );
}

async function Order({ params }: { params: PageProps<"/dashboard/commandes/[number]">["params"] }) {
  const { number } = await params;
  if (!/^\d{1,12}$/.test(number)) notFound();
  const store = await getMyStore();
  if (!store) notFound();
  const order = await getOrder(store, Number(number));
  if (!order) notFound();

  const tz = timeZoneFor(store.country);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
      .format(new Date(iso))
      .replace(/ /g, " ");
  const money = (n: number) => formatMoney(n, order.currency);
  const phoneDigits = order.customer.phone?.replace(/\D/g, "") ?? "";
  const country = findCountry(order.customer.country ?? order.country);
  const firstName = order.customer.name?.split(" ")[0] ?? "";

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-[24px] font-bold tracking-[-0.02em] tabular-nums">Commande #{order.number}</h1>
        <OrderStatusBadge status={displayOrderStatus(order.status, order.createdAt)} />
        <span className="w-full text-[13px] text-ink-muted">
          Passée le {fmt(order.createdAt)}
          {order.paidAt ? ` · payée le ${fmt(order.paidAt)}` : ""}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* Produits */}
          <section aria-labelledby="items-title" className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
            <h2 id="items-title" className="text-[15px] font-bold">
              Produit{order.items.length > 1 ? "s" : ""}
            </h2>
            <ul className="flex flex-col divide-y divide-line">
              {order.items.map((i) => (
                <li key={i.productId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/dashboard/produits/${i.productId}`} className="min-w-0 truncate font-medium hover:underline">
                    {i.name}
                    {i.quantity > 1 ? <span className="text-ink-muted"> × {i.quantity}</span> : null}
                  </Link>
                  <span className="shrink-0 tabular-nums">{money(i.unit * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1.5 border-t border-line pt-3 text-sm">
              {order.discount > 0 ? (
                <Row label="Réduction" value={`− ${money(order.discount)}`} />
              ) : null}
              <Row label="Total payé par le client" value={money(order.total)} strong />
            </dl>
          </section>

          {/* Paiements */}
          <section aria-labelledby="pay-title" className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
            <h2 id="pay-title" className="text-[15px] font-bold">
              Paiement{order.payments.length > 1 ? ` · ${order.payments.length} tentatives` : ""}
            </h2>
            {order.payments.length === 0 ? (
              <p className="text-sm text-ink-muted">Aucun paiement lancé.</p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {order.payments.map((p) => {
                  const net = findNetwork(p.network);
                  const st = PAYMENT_STATUS[p.status];
                  return (
                    <li key={p.id} className="flex gap-3 rounded-[12px] bg-sidebar p-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white">
                        {net ? <NetworkLogo network={net} size={22} /> : null}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{net?.label ?? (p.method === "card" ? "Carte bancaire" : "Paiement")}</span>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </div>
                        <span className="text-xs text-ink-muted">
                          {money(p.amount)} · {fmt(p.createdAt)}
                        </span>
                        {p.status === "failed" ? (
                          <div className="mt-1 flex flex-col gap-0.5 rounded-[8px] bg-danger-bg px-2.5 py-2 text-xs text-danger">
                            <strong className="font-semibold">{failureLabel(p.failureCode) ?? "Échec"}</strong>
                            {p.failureReason && p.failureReason !== failureLabel(p.failureCode) ? (
                              <span className="break-words opacity-90">{p.failureReason}</span>
                            ) : null}
                          </div>
                        ) : null}
                        {p.reference ? <span className="truncate font-mono text-[11px] text-ink-muted">Réf. {p.provider} {p.reference}</span> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          {/* Client */}
          <section aria-labelledby="client-title" className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
            <h2 id="client-title" className="text-[15px] font-bold">
              Client
            </h2>
            <div className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{order.customer.name ?? "—"}</span>
              {country ? (
                <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                  <Flag code={country.code} /> {country.name}
                </span>
              ) : null}
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <a href={`mailto:${order.customer.email}`} className="flex items-center gap-2 break-all text-brand-2 hover:underline">
                  <Mail aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                  {order.customer.email}
                </a>
              </li>
              {order.customer.phone ? (
                <li>
                  <a href={`tel:${order.customer.phone}`} className="flex items-center gap-2 text-brand-2 hover:underline">
                    <Phone aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                    {order.customer.phone}
                  </a>
                </li>
              ) : null}
            </ul>
            {phoneDigits ? (
              <a
                href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Bonjour ${firstName}, merci pour votre commande n° ${order.number} sur ${store.name} !`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable flex h-11 items-center justify-center gap-2 rounded-field bg-[#25D366] text-sm font-bold text-white hover:brightness-105"
              >
                <MessageCircle aria-hidden className="size-4" strokeWidth={2.2} />
                Écrire sur WhatsApp
              </a>
            ) : null}
            {order.status === "paid" ? <ResendAccessButton orderId={order.id} email={order.customer.email} /> : null}
          </section>

          {/* Argent */}
          {order.status === "paid" || order.status === "refunded" ? (
            <section aria-labelledby="money-title" className="flex flex-col gap-2 rounded-card border border-line-strong p-4">
              <h2 id="money-title" className="text-[15px] font-bold">
                Votre gain
              </h2>
              <dl className="flex flex-col gap-1.5 text-sm">
                <Row label="Payé par le client" value={money(order.total)} />
                {order.fee != null ? <Row label="Commission Boutiko" value={`− ${money(order.fee)}`} muted /> : null}
                {order.net != null ? <Row label="Vous recevez" value={money(order.net)} strong accent /> : null}
              </dl>
              {order.status === "refunded" ? <p className="text-xs text-ink-muted">Commande remboursée : ce montant a été retiré de votre solde.</p> : null}
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Row({ label, value, strong, muted, accent }: { label: string; value: string; strong?: boolean; muted?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={cn(muted ? "text-ink-muted" : "text-ink-soft")}>{label}</dt>
      <dd className={cn("tabular-nums", strong && "font-bold", accent && "text-brand", muted && "text-ink-muted")}>{value}</dd>
    </div>
  );
}
