import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpFromLine, Banknote, Landmark, Percent, ShoppingBag, Store, Wallet } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { StatCard } from "@/components/ui/stat-card";
import { formatMoney, formatMoneyShort, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Overview = Record<
  | "gmv" | "gmv_today" | "gmv_30" | "sales" | "sales_today" | "commission" | "commission_30" | "provider_fees"
  | "stores" | "stores_active" | "sellers_balance" | "payouts_pending" | "payouts_pending_amount",
  number
>;

export default function AdminHome() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="flex items-center gap-3 text-[22px] font-bold tracking-[-0.02em]">
        Vue d&apos;ensemble
        <LiveRefresh seconds={30} />
      </h1>
      <Suspense fallback={<div aria-hidden className="h-[300px] rounded-panel bg-subtle" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error || !data) return <p className="text-sm text-danger">Chiffres indisponibles : {error?.message}</p>;
  const o = Object.fromEntries(Object.entries(data as Record<string, unknown>).map(([k, v]) => [k, Number(v ?? 0)])) as Overview;
  const cur = "XOF";
  const net = o.commission - o.provider_fees;

  return (
    <>
      {o.payouts_pending > 0 ? (
        <Link
          href="/admin/retraits"
          className="pressable flex items-center gap-3 rounded-panel border border-warning/30 bg-warning-bg p-4 text-warning hover:brightness-[0.98]"
        >
          <ArrowUpFromLine aria-hidden className="size-5 shrink-0" />
          <span className="flex-1 text-sm font-semibold">
            {o.payouts_pending} retrait{o.payouts_pending > 1 ? "s" : ""} à traiter · {formatMoney(o.payouts_pending_amount, cur)}
          </span>
          <span className="text-sm font-bold">Traiter →</span>
        </Link>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Volume de ventes total" value={formatMoneyShort(o.gmv, cur)} icon={<Banknote />} />
        <StatCard label="Ventes aujourd'hui" value={`${formatNumber(o.sales_today)} · ${formatMoneyShort(o.gmv_today, cur)}`} icon={<ShoppingBag />} />
        <StatCard label="Volume · 30 jours" value={formatMoneyShort(o.gmv_30, cur)} icon={<Banknote />} />
        <StatCard label="Nombre de ventes" value={formatNumber(o.sales)} icon={<ShoppingBag />} />
        <StatCard label="Commissions brutes" value={formatMoneyShort(o.commission, cur)} icon={<Percent />} />
        <StatCard label="Frais des prestataires" value={formatMoneyShort(o.provider_fees, cur)} icon={<Landmark />} />
        <StatCard label="Gain net Boutiko" value={formatMoneyShort(net, cur)} icon={<Wallet />} />
        <StatCard label="Boutiques (actives 30 j)" value={`${formatNumber(o.stores)} (${formatNumber(o.stores_active)})`} icon={<Store />} />
      </div>

      <div className="rounded-panel border border-line-strong p-4 text-sm">
        <span className="text-ink-muted">Argent dû aux vendeurs (soldes) : </span>
        <strong className="tabular-nums">{formatMoney(o.sellers_balance, cur)}</strong>
        <span className="text-ink-muted"> · commissions sur 30 jours : </span>
        <strong className="tabular-nums">{formatMoney(o.commission_30, cur)}</strong>
      </div>
    </>
  );
}
