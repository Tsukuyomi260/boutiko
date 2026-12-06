import "server-only";
import { api } from "@/lib/api";

/** Alerte Telegram après un changement de statut de retrait (sans bloquer si l'API ne répond pas). */
export async function notifyPayout(payoutId: string) {
  await api(`/notify/payout/${encodeURIComponent(payoutId)}`, { method: "POST" }).catch(() => {});
}
