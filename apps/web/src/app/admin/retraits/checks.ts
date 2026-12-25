import type { AdminPayout } from "@/lib/admin-data";
import type { PayoutAccount } from "@/lib/payouts";

/** Le compte qui recevra l'argent, comparé aux retraits déjà envoyés à cette boutique. */
export type AccountCheck =
  /** Déjà payé sur ce compte, `times` fois. */
  | { kind: "known"; times: number }
  /** Aucun retrait envoyé jusqu'ici. */
  | { kind: "first" }
  /** L'argent partait sur un autre compte : possible piratage du compte vendeur. */
  | { kind: "changed"; last: PayoutAccount };

const same = (a: PayoutAccount | null, b: PayoutAccount | null) => a !== null && b !== null && a.network === b.network && a.phone === b.phone;

/** `all` : tous les retraits, du plus récent au plus ancien. */
export function checkAccount(payout: AdminPayout, all: AdminPayout[]): AccountCheck {
  const sent = all.filter((p) => p.storeId === payout.storeId && p.status === "paid");
  const times = sent.filter((p) => same(p.account, payout.account)).length;
  if (times > 0) return { kind: "known", times };
  const last = sent.find((p) => p.account)?.account;
  return last ? { kind: "changed", last } : { kind: "first" };
}

/** Autres boutiques qui ont demandé un retrait sur le même compte. */
export function storesSharing(payout: AdminPayout, all: AdminPayout[]): string[] {
  const names = all.filter((p) => p.storeId !== payout.storeId && p.status !== "canceled" && same(p.account, payout.account)).map((p) => p.storeName);
  return [...new Set(names)];
}
