"use server";

import { refresh, updateTag } from "next/cache";
import { api, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { REVIEW_MAX } from "@/lib/reviews";
import { getMyStore } from "@/lib/store";
import { storeTag } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";

type Refusal = { ok: false; error: string };
type Result = { ok: true } | Refusal;
const GENERIC = "Une erreur est survenue. Réessayez.";
const EXPIRED = "Votre session a expiré. Reconnectez-vous.";

/** Seuls la réponse et le masquage sont au vendeur : la base refuse tout autre changement d'un avis. */
async function updateReview(id: string, values: { reply: string | null; replied_at: string | null } | { comment_hidden: boolean }): Promise<Result> {
  const user = await getCurrentUser();
  const store = user ? await getMyStore() : null;
  if (!store) return { ok: false, error: EXPIRED };
  const supabase = await createClient();
  const { data, error } = await supabase.from("product_reviews").update(values).eq("id", id).eq("store_id", store.id).select("id");
  if (error || !data.length) return { ok: false, error: GENERIC };
  updateTag(storeTag(store.slug));
  return { ok: true };
}

/** Réponse publique du vendeur. Vide : elle est retirée. */
export async function replyToReview(id: string, text: string): Promise<Result> {
  const reply = text.trim();
  if (reply.length > REVIEW_MAX) return { ok: false, error: "Votre réponse est trop longue." };
  return updateReview(id, { reply: reply || null, replied_at: reply ? new Date().toISOString() : null });
}

/** Cache ou réaffiche le texte d'un avis. Sa note compte dans tous les cas. */
export async function setReviewHidden(id: string, hidden: boolean): Promise<Result> {
  return updateReview(id, { comment_hidden: hidden });
}

/** Envoie le lien pour donner son avis aux clients qui ne l'ont pas encore reçu. */
export async function askReviews(): Promise<{ ok: true; sent: number; left: number; limited: boolean } | Refusal> {
  const [supabase, store] = await Promise.all([createClient(), getMyStore()]);
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token || !store) return { ok: false, error: EXPIRED };
  try {
    const res = await api<{ sent: number; left: number; limited: boolean }>("/reviews/ask", { method: "POST", token, body: { storeId: store.id } });
    refresh();
    return { ok: true, ...res };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : GENERIC };
  }
}
