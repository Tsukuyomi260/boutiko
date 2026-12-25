"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { notifyPayout } from "@/lib/notify";
import { payCountry } from "@/lib/payment-networks";
import { checkPayout, type PayoutAccount, type PayoutError } from "@/lib/payouts";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export type PayoutResult = { ok: true } | { ok: false; error: PayoutError };
const fail = (message: string, field?: PayoutError["field"]): PayoutResult => ({ ok: false, error: { message, field } });

const EXPIRED = "Votre session a expiré. Reconnectez-vous.";

/** Demande de retrait vers un compte Mobile Money. Le montant est bloqué tout de suite. La réponse contient la page à jour. */
export async function requestPayout(input: PayoutAccount & { amount: string }): Promise<PayoutResult> {
  const user = await getCurrentUser();
  const store = user ? await getMyStore() : null;
  if (!store) return fail(EXPIRED);

  const checked = checkPayout(input, store.currency);
  if (!checked.ok) return checked;
  const { amount, account } = checked;

  const supabase = await createClient();
  const { data: payoutId, error } = await supabase.rpc("request_payout", {
    p_store_id: store.id,
    p_amount: amount,
    p_currency: store.currency,
    p_method: "mobile_money",
    p_destination: { network: account.network, country: account.country, phone: `+${payCountry(account.country).dial}${account.phone}`, holder_name: account.holder },
  });
  if (error) {
    if (/insuffisant/i.test(error.message)) return fail("Solde disponible insuffisant.", "amount");
    if (/propriétaire/i.test(error.message)) return fail("Seul le propriétaire de la boutique peut retirer.");
    if (/ne peut pas effectuer/i.test(error.message)) return fail("Les retraits sont suspendus pour cette boutique.");
    return fail("La demande n'a pas pu être enregistrée. Réessayez.");
  }
  if (typeof payoutId === "string") notifyPayout(payoutId);
  refresh();
  return { ok: true };
}

export async function cancelPayout(id: string): Promise<PayoutResult> {
  const user = await getCurrentUser();
  if (!user) return fail(EXPIRED);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_payout", { p_payout_id: id });
  // Même refusée, la demande a pu changer d'état entre-temps : la page se met à jour.
  refresh();
  if (error) return fail(/traitement/i.test(error.message) ? "Ce retrait est déjà en cours de traitement." : "Annulation impossible. Réessayez.");
  notifyPayout(id);
  return { ok: true };
}
