import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NetworkLogo } from "@/components/storefront/network-logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { findNetwork } from "@/lib/payment-networks";
import { createClient } from "@/lib/supabase/server";
import { PayoutActions } from "./payout-actions";

export const metadata: Metadata = { title: "Retraits" };

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "accent" }> = {
  requested: { label: "Demandé", tone: "warning" },
  approved: { label: "Validé", tone: "accent" },
  processing: { label: "En cours", tone: "accent" },
  paid: { label: "Envoyé", tone: "success" },
  rejected: { label: "Refusé", tone: "danger" },
  canceled: { label: "Annulé", tone: "neutral" },
};

type Row = {
  id: string;
  store_name: string;
  store_slug: string;
  owner_email: string | null;
  amount: number;
  currency: string;
  status: string;
  destination: { network?: string; phone?: string; holder_name?: string };
  rejection_reason: string | null;
  provider_reference: string | null;
  created_at: string;
  paid_at: string | null;
  available: number;
};

export default function AdminPayoutsPage(props: PageProps<"/admin/retraits">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Retraits</h1>
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
        <List {...props} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: PageProps<"/admin/retraits">) {
  const sp = await searchParams;
  const all = sp.vue === "tous";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_payouts", { p_statuses: all ? null : ["requested", "approved", "processing"], p_limit: 200 });
  if (error) return <p className="text-sm text-danger">Liste indisponible : {error.message}</p>;
  const rows = (data ?? []) as Row[];
  const fmt = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <>
      <div className="flex gap-2">
        {[
          ["À traiter", "/admin/retraits", !all],
          ["Tous", "/admin/retraits?vue=tous", all],
        ].map(([label, href, active]) => (
          <Link
            key={String(href)}
            href={String(href)}
            className={cn("flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold", active ? "border-ink bg-ink text-white" : "border-line-strong text-ink-soft hover:bg-sidebar")}
          >
            {label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line-strong px-6 py-12 text-center text-sm text-ink-muted">
          {all ? "Aucun retrait pour l'instant." : "Rien à traiter. 🎉"}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
          {rows.map((r) => {
            const net = findNetwork(r.destination?.network);
            const st = STATUS[r.status] ?? STATUS.requested;
            const open = ["requested", "approved", "processing"].includes(r.status);
            return (
              <li key={r.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white">
                    {net ? <NetworkLogo network={net} size={24} /> : null}
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <strong className="text-base font-bold tabular-nums">{formatMoney(Number(r.amount), r.currency)}</strong>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </span>
                    <span className="truncate text-[13px]">
                      <span className="font-semibold">{r.destination?.holder_name}</span> · {net?.label ?? r.destination?.network} ·{" "}
                      <span className="font-mono">{r.destination?.phone}</span>
                    </span>
                    <span className="truncate text-xs text-ink-muted">
                      {r.store_name} ({r.owner_email}) · demandé le {fmt(r.created_at)}
                      {open ? ` · solde restant ${formatMoney(Number(r.available), r.currency)}` : ""}
                      {r.provider_reference ? ` · réf. ${r.provider_reference}` : ""}
                    </span>
                    {r.rejection_reason ? <span className="text-xs text-danger">Motif : {r.rejection_reason}</span> : null}
                  </div>
                </div>
                {open ? <PayoutActions id={r.id} status={r.status} /> : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-ink-muted">
        Envoi : faites le transfert depuis Money Fusion (ou SasPay pour les anciennes ventes), puis « Marquer envoyé » avec la référence. Le vendeur est prévenu sur Telegram.
      </p>
    </>
  );
}
