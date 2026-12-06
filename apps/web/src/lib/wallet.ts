import "server-only";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/** Retrait minimum (unités minimales de la devise de la boutique). */
export const MIN_PAYOUT: Record<string, number> = { XOF: 1000, XAF: 1000, GNF: 10000, CDF: 100000, NGN: 100000, GHS: 2000 };
export const minPayout = (currency: string) => MIN_PAYOUT[currency] ?? 1000;

export type PayoutStatus = "requested" | "approved" | "processing" | "paid" | "rejected" | "canceled";
export type PayoutDestination = { network?: string; country?: string; phone?: string; holder_name?: string };

export type Payout = {
  id: string;
  amount: number;
  currency: string;
  status: PayoutStatus;
  destination: PayoutDestination;
  rejectionReason: string | null;
  createdAt: string;
  paidAt: string | null;
};

export type Movement = { id: number; kind: string; amount: number; createdAt: string; orderNumber: number | null; payoutId: string | null };

export async function getWallet(store: MyStore) {
  const supabase = await createClient();
  const [balanceRes, payoutsRes, movementsRes] = await Promise.all([
    supabase
      .from("store_balances")
      .select("available_amount, pending_amount, reserved_amount")
      .eq("store_id", store.id)
      .eq("currency", store.currency)
      .maybeSingle(),
    supabase
      .from("payouts")
      .select("id, amount, currency, status, destination, rejection_reason, created_at, paid_at")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.rpc("store_wallet_movements", { p_store: store.id, p_currency: store.currency, p_limit: 50 }),
  ]);

  const payouts: Payout[] = (payoutsRes.data ?? []).map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status as PayoutStatus,
    destination: (p.destination ?? {}) as PayoutDestination,
    rejectionReason: p.rejection_reason,
    createdAt: p.created_at,
    paidAt: p.paid_at,
  }));
  const movements: Movement[] = ((movementsRes.data ?? []) as { id: number; kind: string; amount: number; created_at: string; order_number: number | null; payout_id: string | null }[]).map(
    (m) => ({ id: m.id, kind: m.kind, amount: Number(m.amount), createdAt: m.created_at, orderNumber: m.order_number, payoutId: m.payout_id }),
  );

  return {
    available: Number(balanceRes.data?.available_amount ?? 0),
    pending: Number(balanceRes.data?.pending_amount ?? 0),
    reserved: Number(balanceRes.data?.reserved_amount ?? 0),
    payouts,
    movements,
    lastDestination: payouts.find((p) => p.destination?.phone)?.destination ?? null,
  };
}
