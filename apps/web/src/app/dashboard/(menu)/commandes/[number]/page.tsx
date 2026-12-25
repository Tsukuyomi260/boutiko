import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LockKeyholeOpen, Mail, MessageCircle, Package, Phone, ShoppingBag, Undo2, type LucideIcon } from "lucide-react";
import { TYPE_ICONS } from "@/app/dashboard/produits/_components/product-bits";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Flag } from "@/components/storefront/flag";
import { NetworkTile } from "@/components/storefront/network-logo";
import { Badge, displayOrderStatus, OrderStatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { storeDates, timeZoneFor, type StoreDates } from "@/lib/dates";
import { formatMoney, formatMoneyShort } from "@/lib/format";
import { getOrder, type OrderDetail } from "@/lib/orders";
import { failureLabel } from "@/lib/payment-failures";
import { findNetwork } from "@/lib/payment-networks";
import { PRODUCT_TYPES } from "@/lib/products";
import { initials } from "@/lib/slug";
import { getMyStore } from "@/lib/store";
import { ResendAccessButton } from "../resend-button";

export const metadata: Metadata = { title: "Commande" };

const BACK = { href: "/dashboard/commandes", label: "Retour aux commandes" };

export default function OrderPage({ params }: PageProps<"/dashboard/commandes/[number]">) {
  return (
    <Page>
      <Suspense fallback={<OrderSkeleton />}>
        <Order params={params} />
      </Suspense>
    </Page>
  );
}

async function Order({ params }: { params: PageProps<"/dashboard/commandes/[number]">["params"] }) {
  const { number } = await params;
  if (!/^\d{1,12}$/.test(number)) notFound();
  const store = await getMyStore();
  if (!store) notFound();
  const order = await getOrder(store, Number(number));
  if (!order) notFound();
  const dates = storeDates(timeZoneFor(store.country));
  const status = <OrderStatusBadge status={displayOrderStatus(order.status, order.createdAt)} />;

  return (
    <>
      <PageHeader
        back={BACK}
        title={`Commande #${order.number}`}
        aside={<span className="hidden lg:flex">{status}</span>}
        description={
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 lg:pt-0">
            <span className="flex lg:hidden">{status}</span>
            {dates.full(order.createdAt)}
          </span>
        }
      />
      {/* Téléphone : montant, client, suivi. Ordinateur : le client à droite. */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-4">
        <SummaryCard order={order} />
        <CustomerCard order={order} storeName={store.name} className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start" />
        <TimelineCard order={order} dates={dates} />
      </div>
    </>
  );
}

/* ——— Montants ——— */

function SummaryCard({ order }: { order: OrderDetail }) {
  const money = (n: number) => formatMoney(n, order.currency);
  const paid = order.status === "paid" || order.status === "refunded";
  // Un seul article au prix du total : inutile d'écrire deux fois le même montant.
  const showPrices = order.items.length > 1 || order.discount > 0;
  return (
    <Card as="section" aria-label="Produit et montants" className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {order.items.map((i) => {
          const Icon = i.type ? TYPE_ICONS[i.type] : Package;
          return (
            <li key={i.productId}>
              <Link href={`/dashboard/produits/${i.productId}`} className="pressable flex items-center gap-3.5">
                <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-tint text-brand">
                  {i.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.coverUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon aria-hidden className="size-6" strokeWidth={1.6} />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="line-clamp-2 text-[15.5px] leading-[1.35] font-semibold tracking-[-0.01em]">{i.name}</strong>
                  <span className="text-sm text-ink-muted">
                    {i.type ? PRODUCT_TYPES[i.type].label : "Produit"}
                    {i.quantity > 1 ? ` × ${i.quantity}` : ""}
                  </span>
                </span>
                {showPrices ? <span className="shrink-0 text-[15px] font-medium">{formatMoneyShort(i.unit * i.quantity, order.currency)}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <dl className="flex flex-col gap-2.5 border-t border-line pt-4 text-[15px]">
        {order.discount > 0 ? <Line label="Réduction" value={`− ${money(order.discount)}`} /> : null}
        <Line label={paid ? "Payé par le client" : "Total de la commande"} value={money(order.total)} strong />
        {paid && order.fee != null ? <Line label="Commission Boutiko" value={`− ${money(order.fee)}`} /> : null}
      </dl>

      {paid && order.net != null ? (
        <div className="flex flex-col gap-0.5 rounded-[20px] bg-tint px-[18px] py-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold">Vous recevez</span>
            <strong className={cn("text-[19px] font-semibold tracking-[-0.02em]", order.status === "refunded" && "text-ink-muted line-through")}>{money(order.net)}</strong>
          </div>
          {order.status === "refunded" ? <span className="text-sm text-ink-soft">Commande remboursée&nbsp;: ce montant a été retiré de votre solde.</span> : null}
        </div>
      ) : null}
    </Card>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className={cn(strong ? "font-semibold" : "text-ink-soft")}>{value}</dd>
    </div>
  );
}

/* ——— Client ——— */

function CustomerCard({ order, storeName, className }: { order: OrderDetail; storeName: string; className?: string }) {
  const { customer } = order;
  const country = findCountry(customer.country ?? order.country);
  const phoneDigits = customer.phone?.replace(/\D/g, "") ?? "";
  const hello = `Bonjour${customer.name ? ` ${customer.name.split(" ")[0]}` : ""}`;
  const paid = order.status === "paid";
  const message =
    paid || order.status === "refunded"
      ? `${hello}, merci pour votre commande n° ${order.number} sur ${storeName}\u00a0!`
      : `${hello}, votre paiement pour « ${order.items[0]?.name ?? "votre commande"} » sur ${storeName} n'est pas passé. Puis-je vous aider à réessayer ?`;

  return (
    <Card as="section" aria-labelledby="client" className={cn("flex flex-col gap-4", className)}>
      <CardHeader id="client" title="Client" />
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-tint text-[15px] font-bold text-brand">
          {initials(customer.name ?? customer.email)}
        </span>
        <div className="flex min-w-0 flex-col">
          <strong className="truncate text-base leading-[1.35] font-semibold">{customer.name ?? "Sans nom"}</strong>
          {country ? (
            <span className="flex items-center gap-1.5 text-sm text-ink-muted">
              <Flag code={country.code} className="h-3 w-[18px] rounded-[2px]" />
              {country.name}
            </span>
          ) : null}
        </div>
      </div>
      <ul className="flex flex-col border-t border-line pt-1.5">
        <Contact icon={Mail} href={`mailto:${customer.email}`}>
          {customer.email}
        </Contact>
        {customer.phone ? (
          <Contact icon={Phone} href={`tel:${customer.phone}`}>
            {customer.phone}
          </Contact>
        ) : null}
      </ul>
      <div className="flex flex-col gap-2.5">
        {phoneDigits ? (
          <a
            href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            // Paiement raté : le message est la première chose à faire.
            className={buttonClasses({ variant: paid || order.status === "refunded" ? "secondary" : "primary" })}
          >
            <MessageCircle aria-hidden strokeWidth={2} />
            {paid || order.status === "refunded" ? "Écrire sur WhatsApp" : "Relancer sur WhatsApp"}
          </a>
        ) : null}
        {paid ? <ResendAccessButton orderId={order.id} email={customer.email} /> : null}
      </div>
    </Card>
  );
}

function Contact({ icon: Icon, href, children }: { icon: LucideIcon; href: string; children: string }) {
  return (
    <li>
      <a href={href} className="group flex min-h-11 items-center gap-3 text-[15px] font-medium">
        <Icon aria-hidden className="size-[18px] shrink-0 text-ink-muted" strokeWidth={1.9} />
        <span className="min-w-0 wrap-anywhere group-hover:text-brand group-hover:underline">{children}</span>
      </a>
    </li>
  );
}

/* ——— Suivi ——— */

const PAYMENT_STATUS: Record<OrderDetail["payments"][number]["status"], { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  succeeded: { label: "Réussi", tone: "success" },
  pending: { label: "En cours", tone: "warning" },
  failed: { label: "Échoué", tone: "danger" },
  canceled: { label: "Annulé", tone: "neutral" },
  refunded: { label: "Remboursé", tone: "neutral" },
};

/** De la commande à la livraison, avec chaque tentative de paiement. */
function TimelineCard({ order, dates }: { order: OrderDetail; dates: StoreDates }) {
  // Du plus ancien au plus récent : on lit l'histoire de haut en bas.
  const payments = [...order.payments].reverse();
  const paid = order.status === "paid" || order.status === "refunded";
  return (
    <Card as="section" aria-labelledby="suivi" className="flex flex-col gap-5">
      <CardHeader id="suivi" title="Suivi" description={payments.length > 1 ? `${payments.length} tentatives de paiement` : undefined} />
      <ol className="flex flex-col">
        <Step mark={<StepIcon icon={ShoppingBag} />} title="Commande passée" time={dates.hour(order.createdAt)} last={payments.length === 0 && !paid}>
          {dates.day(order.createdAt)}
          {payments.length === 0 && !paid ? ". Aucun paiement lancé." : ""}
        </Step>
        {payments.map((p, i) => {
          const network = findNetwork(p.network);
          // « En cours » depuis plus de 30 minutes : le client n'a pas validé sur son téléphone.
          const stale = p.status === "pending" && displayOrderStatus("pending", p.createdAt) === "abandoned";
          const status = stale ? { label: "Jamais validé", tone: "neutral" as const } : PAYMENT_STATUS[p.status];
          const label = p.status === "failed" ? (failureLabel(p.failureCode) ?? "Échec") : null;
          return (
            <Step
              key={p.id}
              mark={<NetworkTile network={network} />}
              title={network?.label ?? (p.method === "card" ? "Carte bancaire" : "Paiement")}
              badge={<Badge tone={status.tone}>{status.label}</Badge>}
              time={dates.hour(p.createdAt)}
              last={i === payments.length - 1 && !paid}
            >
              {label ? <span className="block font-medium text-danger">{label}</span> : null}
              {p.status === "failed" && p.failureReason && p.failureReason !== label ? <span className="block wrap-anywhere">{p.failureReason}</span> : null}
              {p.reference ? (
                <span className="block wrap-anywhere">
                  {p.provider}, réf. {p.reference}
                </span>
              ) : null}
            </Step>
          );
        })}
        {paid && order.paidAt ? (
          <Step mark={<StepIcon icon={LockKeyholeOpen} done />} title="Accès ouvert au client" time={dates.hour(order.paidAt)} last={order.status !== "refunded"}>
            Tout de suite après le paiement.
          </Step>
        ) : null}
        {order.status === "refunded" ? <Step mark={<StepIcon icon={Undo2} />} title="Commande remboursée" last /> : null}
      </ol>
    </Card>
  );
}

function StepIcon({ icon: Icon, done }: { icon: LucideIcon; done?: boolean }) {
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", done ? "bg-brand text-white" : "bg-subtle text-ink-soft")}>
      <Icon className="size-[19px]" strokeWidth={1.9} />
    </span>
  );
}

function Step({ mark, title, badge, time, last, children }: { mark: ReactNode; title: string; badge?: ReactNode; time?: string; last?: boolean; children?: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <div className="flex flex-col items-center">
        {mark}
        {last ? null : <span aria-hidden className="my-1.5 min-h-4 w-0.5 flex-1 rounded-full bg-line-strong" />}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col justify-center gap-0.5", last ? "min-h-10" : "pb-5")}>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <strong className="text-[15px] leading-[1.35] font-semibold">{title}</strong>
          {badge}
          {time ? <span className="ml-auto text-[13px] text-ink-muted">{time}</span> : null}
        </div>
        {children ? <div className="text-sm leading-[1.45] text-ink-muted">{children}</div> : null}
      </div>
    </li>
  );
}

function OrderSkeleton() {
  return (
    <>
      <PageHeader back={BACK} title="Commande" />
      <div aria-hidden className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-4">
        <SkeletonCard className="h-[270px]" />
        <SkeletonCard className="h-[270px]" />
      </div>
    </>
  );
}
