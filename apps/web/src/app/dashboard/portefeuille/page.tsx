import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDownLeft, ArrowUpFromLine, ArrowUpRight, Clock, Wallet } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { cn } from "@/lib/cn";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { getMyStore } from "@/lib/store";
import { getWallet, minPayout, type Movement } from "@/lib/wallet";

export const metadata: Metadata = { title: "Portefeuille" };

/** Libellé lisible d'un mouvement du solde. */
function label(m: Movement) {
  switch (m.kind) {
    case "release":
      return m.orderNumber ? `Vente · commande n° ${m.orderNumber}` : "Vente";
    case "sale":
      return m.orderNumber ? `Vente · commande n° ${m.orderNumber}` : "Vente";
    case "refund":
      return m.orderNumber ? `Remboursement · commande n° ${m.orderNumber}` : "Remboursement";
    case "payout_request":
      return "Retrait demandé";
    case "payout_rejected":
      return "Retrait annulé · montant rendu";
    case "payout_paid":
      return "Retrait envoyé";
    default:
      return "Ajustement";
  }
}

export default function WalletPage() {
  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:py-8">
      <h1 className="flex items-center gap-3 text-[22px] font-bold tracking-[-0.02em]">
        Portefeuille
        <LiveRefresh />
      </h1>
      <Suspense fallback={<div aria-hidden className="h-[420px] rounded-panel bg-subtle" />}>
        <WalletContent />
      </Suspense>
    </div>
  );
}

async function WalletContent() {
  const store = await getMyStore();
  if (!store) return null;
  const w = await getWallet(store);
  const cur = store.currency;
  const tz = timeZoneFor(store.country);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(/ /g, " ");
  const canWithdraw = w.available >= minPayout(cur);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col justify-between gap-4 rounded-panel bg-brand p-4 text-white sm:col-span-2 lg:p-5">
          <div className="flex flex-col gap-1">
            <span className="flex items-center gap-2 text-[13px] text-[#cdedea]">
              <Wallet aria-hidden className="size-4" /> Solde disponible
            </span>
            <strong className="text-[34px] leading-tight font-bold tabular-nums tracking-[-0.02em]">{formatMoney(w.available, cur)}</strong>
            <span className="text-xs text-[#cdedea]">Votre part des ventes, commission déjà déduite.</span>
          </div>
          <Link
            href="/dashboard/retraits"
            className={cn(
              "pressable flex h-11 w-fit items-center gap-2 rounded-field px-4 text-sm font-bold",
              canWithdraw ? "bg-accent text-accent-ink hover:bg-[#05c493]" : "bg-white/15 text-white",
            )}
          >
            <ArrowUpFromLine aria-hidden className="size-4" strokeWidth={2.4} />
            {canWithdraw ? "Retirer" : `Retrait dès ${formatMoney(minPayout(cur), cur)}`}
          </Link>
        </div>
        <div className="grid gap-3">
          <div className="flex flex-col gap-1 rounded-panel bg-subtle p-4">
            <span className="flex items-center gap-1.5 text-[13px] text-ink-soft">
              <Clock aria-hidden className="size-3.5" /> En attente
            </span>
            <strong className="text-lg font-bold tabular-nums">{formatMoney(w.pending, cur)}</strong>
          </div>
          <div className="flex flex-col gap-1 rounded-panel bg-subtle p-4">
            <span className="flex items-center gap-1.5 text-[13px] text-ink-soft">
              <ArrowUpFromLine aria-hidden className="size-3.5" /> En cours de retrait
            </span>
            <strong className="text-lg font-bold tabular-nums">{formatMoney(w.reserved, cur)}</strong>
          </div>
        </div>
      </div>

      <section aria-labelledby="moves-title" className="flex flex-col gap-3">
        <h2 id="moves-title" className="text-[17px] font-bold">
          Mouvements
        </h2>
        {w.movements.length === 0 ? (
          <p className="rounded-panel border border-dashed border-line-strong px-6 py-10 text-center text-sm text-ink-muted">
            Chaque vente et chaque retrait apparaîtra ici.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
            {w.movements.map((m) => {
              const incoming = m.amount > 0;
              const content = (
                <>
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-full",
                      incoming ? "bg-tint text-brand" : "bg-subtle text-ink-soft",
                    )}
                  >
                    {incoming ? <ArrowDownLeft aria-hidden className="size-[18px]" strokeWidth={2.2} /> : <ArrowUpRight aria-hidden className="size-[18px]" strokeWidth={2.2} />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{label(m)}</span>
                    <span className="text-xs text-ink-muted">{fmt(m.createdAt)}</span>
                  </span>
                  <strong className={cn("shrink-0 text-sm font-bold tabular-nums", incoming ? "text-brand" : "text-ink")}>
                    {incoming ? "+" : "−"}
                    {formatMoney(Math.abs(m.amount), cur)}
                  </strong>
                </>
              );
              return (
                <li key={m.id}>
                  {m.orderNumber ? (
                    <Link href={`/dashboard/commandes/${m.orderNumber}`} className="pressable flex items-center gap-3 px-3 py-3 hover:bg-sidebar">
                      {content}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-3">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
