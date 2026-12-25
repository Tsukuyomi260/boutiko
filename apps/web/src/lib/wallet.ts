import "server-only";
import type { PayoutAccount, PayoutStatus } from "@/lib/payouts";
import { withoutDial } from "@/lib/phone";
import type { MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/** Une lecture ratée ne doit jamais s'afficher comme un solde à zéro : la page propose de réessayer. */
function check(what: string, error: { message: string } | null) {
  if (error) throw new Error(`Lecture ${what} impossible : ${error.message}`);
}

/** Solde de la boutique : retirable, en attente, et mis de côté par une demande de retrait. */
export async function getBalance(store: MyStore) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("store_balances")
    .select("available_amount, pending_amount, reserved_amount")
    .eq("store_id", store.id)
    .eq("currency", store.currency)
    .maybeSingle();
  check("du solde", error);
  return {
    available: Number(data?.available_amount ?? 0),
    pending: Number(data?.pending_amount ?? 0),
    reserved: Number(data?.reserved_amount ?? 0),
  };
}

/* ——— Retraits ——— */

export type Payout = {
  id: string;
  amount: number;
  currency: string;
  status: PayoutStatus;
  account: PayoutAccount | null;
  rejectionReason: string | null;
  createdAt: string;
  paidAt: string | null;
};

export type Destination = { network?: string; country?: string; phone?: string; holder_name?: string } | null;

export function toAccount(d: Destination): PayoutAccount | null {
  if (!d?.network || !d.phone) return null;
  return { country: d.country ?? "", network: d.network, phone: withoutDial(d.phone, d.country), holder: d.holder_name ?? "" };
}

/** Les 50 derniers retraits, du plus récent au plus ancien. */
export async function listPayouts(store: MyStore): Promise<Payout[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payouts")
    .select("id, amount, currency, status, destination, rejection_reason, created_at, paid_at")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .limit(50);
  check("des retraits", error);
  return (data ?? []).map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status as PayoutStatus,
    account: toAccount(p.destination as Destination),
    rejectionReason: p.rejection_reason,
    createdAt: p.created_at,
    paidAt: p.paid_at,
  }));
}

/** Comptes déjà utilisés, le dernier en premier. Un compte refusé n'est pas proposé de nouveau. */
export function knownAccounts(payouts: Payout[], max = 3): PayoutAccount[] {
  const seen = new Map<string, PayoutAccount>();
  for (const { account, status } of payouts) {
    if (!account || status === "rejected") continue;
    const key = `${account.network} ${account.phone}`;
    if (!seen.has(key)) seen.set(key, account);
  }
  return [...seen.values()].slice(0, max);
}

/** Argent déjà envoyé au vendeur, depuis l'ouverture de la boutique. */
export async function getSentTotal(store: MyStore) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payouts")
    .select("amount, paid_at")
    .eq("store_id", store.id)
    .eq("currency", store.currency)
    .eq("status", "paid")
    .order("paid_at", { ascending: false });
  check("des retraits", error);
  const rows = data ?? [];
  return { total: rows.reduce((sum, p) => sum + Number(p.amount), 0), lastAt: (rows[0]?.paid_at as string | null | undefined) ?? null };
}

/* ——— Mouvements ——— */

export const MOVEMENTS_PER_PAGE = 25;
/** La base ne renvoie pas plus de mouvements à la fois. */
export const MOVEMENTS_MAX = 200;

export type Movement = {
  id: number;
  /** returned : retrait refusé ou annulé, l'argent revient sur le solde. */
  kind: "sale" | "refund" | "payout" | "returned" | "adjustment";
  /** Positif : l'argent arrive. Négatif : il part. */
  amount: number;
  createdAt: string;
  order: { number: number; product: string | null; customer: string | null } | null;
  payout: { status: PayoutStatus; account: PayoutAccount | null } | null;
};

const KINDS: Record<string, Movement["kind"]> = {
  sale: "sale",
  release: "sale",
  refund: "refund",
  payout_request: "payout",
  payout_paid: "payout",
  payout_rejected: "returned",
};

type MovementRow = { id: number; kind: string; amount: number; created_at: string; order_number: number | null; payout_id: string | null };

/** Une page de mouvements du solde disponible, avec le produit vendu ou le compte crédité. */
export async function listMovements(store: MyStore, page: number): Promise<{ items: Movement[]; total: number }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("store_wallet_movements", { p_store: store.id, p_currency: store.currency, p_limit: MOVEMENTS_MAX });
  check("des mouvements", error);
  const all = (data ?? []) as MovementRow[];
  const rows = all.slice((page - 1) * MOVEMENTS_PER_PAGE, page * MOVEMENTS_PER_PAGE);
  const numbers = rows.flatMap((r) => r.order_number ?? []);
  const payoutIds = [...new Set(rows.flatMap((r) => r.payout_id ?? []))];

  const [orders, payouts] = await Promise.all([
    numbers.length ? supabase.from("orders").select("number, customers(full_name, email), order_items(product_name)").eq("store_id", store.id).in("number", numbers) : null,
    payoutIds.length ? supabase.from("payouts").select("id, status, destination").in("id", payoutIds) : null,
  ]);
  const orderOf = new Map(
    (orders?.data ?? []).map((o) => {
      const customer = o.customers as unknown as { full_name: string | null; email: string } | null;
      const products = (o.order_items ?? []) as { product_name: string }[];
      return [Number(o.number), { product: products[0]?.product_name ?? null, customer: customer?.full_name ?? customer?.email ?? null }];
    }),
  );
  const payoutOf = new Map((payouts?.data ?? []).map((p) => [p.id as string, { status: p.status as PayoutStatus, account: toAccount(p.destination as Destination) }]));

  return {
    total: all.length,
    items: rows.map((r) => ({
      id: r.id,
      kind: KINDS[r.kind] ?? "adjustment",
      amount: Number(r.amount),
      createdAt: r.created_at,
      order: r.order_number == null ? null : { number: Number(r.order_number), product: null, customer: null, ...orderOf.get(Number(r.order_number)) },
      payout: r.payout_id ? (payoutOf.get(r.payout_id) ?? null) : null,
    })),
  };
}
