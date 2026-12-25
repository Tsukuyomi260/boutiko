import "server-only";
import { after } from "next/server";
import { api } from "@/lib/api";

/**
 * Alerte Telegram après un changement de statut de retrait. Elle part une fois la réponse envoyée :
 * personne n'attend l'API, et une API en panne ne bloque rien.
 */
export function notifyPayout(payoutId: string) {
  after(() => api(`/notify/payout/${encodeURIComponent(payoutId)}`, { method: "POST" }).catch(() => {}));
}
