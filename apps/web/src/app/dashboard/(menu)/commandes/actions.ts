"use server";

import { api, ApiError } from "@/lib/api";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/** Renvoie au client l'e-mail avec son lien d'accès. */
export async function resendAccess(orderId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: "Votre session a expiré. Reconnectez-vous." };
  try {
    await api(`/orders/${encodeURIComponent(orderId)}/resend-access`, { method: "POST", token });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Une erreur est survenue. Réessayez." };
  }
}

/** Le vendeur a ouvert la page Commandes : la pastille du menu repart de zéro. */
export async function markOrdersSeen(): Promise<void> {
  const store = await getMyStore();
  if (!store) return;
  const supabase = await createClient();
  await supabase.from("stores").update({ orders_seen_at: new Date().toISOString() }).eq("id", store.id);
}
