"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { timeZoneFor } from "@/lib/dates";
import { checkPromo, type PromoField, type PromoInput, type PromoRefusal } from "@/lib/promos";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export type PromoResult = { ok: true } | PromoRefusal;
const fail = (error: string, field?: PromoField): PromoRefusal => ({ ok: false, error, field });
const GENERIC = "Une erreur est survenue. Réessayez.";
const EXPIRED = "Votre session a expiré. Reconnectez-vous.";

async function context() {
  const user = await getCurrentUser();
  const store = user ? await getMyStore() : null;
  return store ? { store, supabase: await createClient() } : null;
}

/** Les trois actions renvoient la page à jour avec leur réponse. */
export async function createPromo(input: PromoInput): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail(EXPIRED);
  const { store, supabase } = ctx;

  const checked = checkPromo(input, store.currency, timeZoneFor(store.country));
  if (!checked.ok) return checked;
  const { code, type, value, maxUses, endsAt } = checked.promo;

  // Produit : il doit appartenir à la boutique (la RLS le garantit aussi).
  if (input.productId) {
    const { data } = await supabase.from("products").select("id").eq("id", input.productId).eq("store_id", store.id).maybeSingle();
    if (!data) return fail("Ce produit n'existe plus. Choisissez-en un autre.");
  }

  const { error } = await supabase.from("promo_codes").insert({
    store_id: store.id,
    code,
    type,
    value,
    currency: type === "fixed" ? store.currency : null,
    product_id: input.productId || null,
    max_uses: maxUses,
    ends_at: endsAt,
  });
  if (error) return error.code === "23505" ? fail("Vous avez déjà un code avec ce nom.", "code") : fail(GENERIC);
  refresh();
  return { ok: true };
}

export async function setPromoActive(id: string, active: boolean): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail(EXPIRED);
  const { error } = await ctx.supabase.from("promo_codes").update({ active }).eq("id", id).eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}

export async function deletePromo(id: string): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail(EXPIRED);
  const { error } = await ctx.supabase.from("promo_codes").delete().eq("id", id).eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}
