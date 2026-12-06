import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowUpFromLine } from "lucide-react";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { Badge } from "@/components/ui/badge";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { findNetwork, payCountry } from "@/lib/payment-networks";
import { getMyStore } from "@/lib/store";
import { getWallet, minPayout, type PayoutStatus } from "@/lib/wallet";
import { CancelPayoutButton } from "./cancel-button";
import { PayoutForm } from "./payout-form";

export const metadata: Metadata = { title: "Retraits" };

const STATUS: Record<PayoutStatus, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "accent" }> = {
  requested: { label: "Demandé", tone: "warning" },
  approved: { label: "Validé", tone: "accent" },
  processing: { label: "En cours d'envoi", tone: "accent" },
  paid: { label: "Envoyé", tone: "success" },
  rejected: { label: "Refusé", tone: "danger" },
  canceled: { label: "Annulé", tone: "neutral" },
};

export default function PayoutsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:py-8">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Retraits</h1>
      <Suspense fallback={<div aria-hidden className="h-[480px] rounded-panel bg-subtle" />}>
        <Payouts />
      </Suspense>
    </div>
  );
}

async function Payouts() {
  const store = await getMyStore();
  if (!store) return null;
  const w = await getWallet(store);
  const tz = timeZoneFor(store.country);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(/ /g, " ");
  const d = w.lastDestination;
  const dial = d?.country ? payCountry(d.country).dial : "";
  const localPhone = d?.phone ? d.phone.replace(/^\+/, "").replace(new RegExp(`^${dial}`), "") : "";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
      <div className="flex flex-col gap-4 lg:order-2">
        <div className="flex flex-col gap-1 rounded-panel bg-brand p-4 text-white">
          <span className="text-[13px] text-[#cdedea]">Solde disponible</span>
          <strong className="text-[28px] leading-tight font-bold tabular-nums">{formatMoney(w.available, store.currency)}</strong>
          {w.reserved > 0 ? <span className="text-xs text-[#cdedea]">{formatMoney(w.reserved, store.currency)} en cours de retrait</span> : null}
        </div>
        <PayoutForm
          available={w.available}
          min={minPayout(store.currency)}
          currency={store.currency}
          defaults={{ country: d?.country ?? store.country ?? "BJ", network: d?.network ?? "", phone: localPhone, holder: d?.holder_name ?? "" }}
        />
      </div>

      <section aria-labelledby="history-title" className="flex flex-col gap-3 lg:order-1">
        <h2 id="history-title" className="text-[17px] font-bold">
          Historique
        </h2>
        {w.payouts.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-tint text-brand">
              <ArrowUpFromLine aria-hidden className="size-5" strokeWidth={1.8} />
            </span>
            <p className="max-w-[320px] text-sm text-ink-muted">Vos demandes de retrait apparaîtront ici, avec leur statut.</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
            {w.payouts.map((p) => {
              const net = findNetwork(p.destination.network);
              const st = STATUS[p.status];
              return (
                <li key={p.id} className="flex items-center gap-3 px-3 py-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white">
                    {net ? <NetworkLogo network={net} size={22} /> : <ArrowUpFromLine aria-hidden className="size-4 text-ink-muted" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <strong className="text-sm font-bold tabular-nums">{formatMoney(p.amount, p.currency)}</strong>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </span>
                    <span className="truncate text-xs text-ink-muted">
                      {net?.label ?? "Mobile Money"} · {p.destination.phone} · {fmt(p.paidAt ?? p.createdAt)}
                    </span>
                    {p.status === "rejected" && p.rejectionReason ? <span className="text-xs text-danger">{p.rejectionReason}</span> : null}
                  </span>
                  {p.status === "requested" ? <CancelPayoutButton id={p.id} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
