import { formatMoney } from "@/lib/format";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { localPhone, phoneHelp } from "@/lib/phone";
import { parsePrice } from "@/lib/products";

/** Retrait minimum (unités minimales de la devise de la boutique). */
const MIN_PAYOUT: Record<string, number> = { XOF: 1000, XAF: 1000, GNF: 10000, CDF: 100000, NGN: 100000, GHS: 2000 };
export const minPayout = (currency: string) => MIN_PAYOUT[currency] ?? 1000;

export type PayoutStatus = "requested" | "approved" | "processing" | "paid" | "rejected" | "canceled";

/** Compte Mobile Money qui reçoit l'argent. `phone` : chiffres sans l'indicatif du pays. */
export type PayoutAccount = { country: string; network: string; phone: string; holder: string };

export type PayoutField = "amount" | "network" | "phone" | "holder";
export type PayoutError = { message: string; /** Champ à corriger. */ field?: PayoutField };

type Checked = { ok: true; amount: number; account: PayoutAccount } | { ok: false; error: PayoutError };

const refuse = (message: string, field: PayoutField): Checked => ({ ok: false, error: { message, field } });

/**
 * Vérifie une demande de retrait : une première fois dans le navigateur, avant l'écran de confirmation,
 * puis sur le serveur avant l'enregistrement. Le solde, lui, est toujours contrôlé par la base.
 */
export function checkPayout(input: PayoutAccount & { amount: string }, currency: string, available?: number): Checked {
  const amount = parsePrice(String(input.amount ?? ""), currency);
  const min = minPayout(currency);
  if (amount == null || amount <= 0) return refuse("Indiquez le montant à retirer.", "amount");
  if (amount < min) return refuse(`Retrait minimum\u00a0: ${formatMoney(min, currency)}.`, "amount");
  if (available !== undefined && amount > available) return refuse(`Vous avez ${formatMoney(available, currency)} disponibles.`, "amount");

  const country = PAY_COUNTRIES.find((c) => c.code === input.country);
  if (!country || !country.networks.some((n) => n.code === input.network)) return refuse("Choisissez votre opérateur.", "network");

  const phone = localPhone(String(input.phone ?? ""), country.code);
  if (!phone) return refuse(phoneHelp(country.code), "phone");

  const holder = String(input.holder ?? "").trim().replace(/\s+/g, " ");
  if (holder.length < 3 || holder.length > 80) return refuse("Indiquez le nom du titulaire du compte.", "holder");

  return { ok: true, amount, account: { country: country.code, network: input.network, phone, holder } };
}
