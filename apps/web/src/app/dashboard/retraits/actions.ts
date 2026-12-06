"use server";

import { getCurrentUser } from "@/lib/auth";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { parsePrice } from "@/lib/products";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { minPayout } from "@/lib/wallet";
import { formatMoney } from "@/lib/format";
import { notifyPayout } from "@/lib/notify";

type Fail = { ok: false; error: string; field?: "amount" | "network" | "phone" | "holder" };
export type PayoutResult = { ok: true } | Fail;
const fail = (error: string, field?: Fail["field"]): Fail => ({ ok: false, error, field });

/** Demande de retrait vers un compte Mobile Money. Le montant est bloqué tout de suite. */
export async function requestPayout(input: { amount: string; country: string; network: string; phone: string; holder: string }): Promise<PayoutResult> {
  const user = await getCurrentUser();
  const store = user ? await getMyStore() : null;
  if (!store) return fail("Votre session a expiré. Reconnectez-vous.");

  const amount = parsePrice(String(input.amount ?? ""), store.currency);
  const min = minPayout(store.currency);
  if (amount == null || amount <= 0) return fail("Indiquez le montant à retirer.", "amount");
  if (amount < min) return fail(`Retrait minimum : ${formatMoney(min, store.currency)}.`, "amount");

  const country = PAY_COUNTRIES.find((c) => c.code === input.country);
  if (!country || !country.networks.some((n) => n.code === input.network)) return fail("Choisissez votre opérateur.", "network");
  let digits = String(input.phone ?? "").replace(/\D/g, "");
  if (digits.startsWith(country.dial) && digits.length > 10) digits = digits.slice(country.dial.length);
  // Bénin : ancien format à 8 chiffres → préfixe 01.
  if (country.code === "BJ" && digits.length === 8) digits = `01${digits}`;
  if (digits.length < 8 || digits.length > 12) return fail("Numéro incomplet.", "phone");
  const holder = String(input.holder ?? "").trim().replace(/\s+/g, " ");
  if (holder.length < 3 || holder.length > 80) return fail("Indiquez le nom du titulaire du compte.", "holder");

  const supabase = await createClient();
  const { data: payoutId, error } = await supabase.rpc("request_payout", {
    p_store_id: store.id,
    p_amount: amount,
    p_currency: store.currency,
    p_method: "mobile_money",
    p_destination: { network: input.network, country: country.code, phone: `+${country.dial}${digits}`, holder_name: holder },
  });
  if (error) {
    if (/insuffisant/i.test(error.message)) return fail("Solde disponible insuffisant.", "amount");
    if (/propriétaire/i.test(error.message)) return fail("Seul le propriétaire de la boutique peut retirer.");
    return fail("La demande n'a pas pu être enregistrée. Réessayez.");
  }
  if (typeof payoutId === "string") await notifyPayout(payoutId);
  return { ok: true };
}

export async function cancelPayout(id: string): Promise<PayoutResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Votre session a expiré. Reconnectez-vous.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_payout", { p_payout_id: id });
  if (error) return fail(/traitement/i.test(error.message) ? "Ce retrait est déjà en cours de traitement." : "Annulation impossible. Réessayez.");
  await notifyPayout(id);
  return { ok: true };
}
