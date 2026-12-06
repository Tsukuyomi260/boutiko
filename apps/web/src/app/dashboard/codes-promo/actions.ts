"use server";

import { getCurrentUser } from "@/lib/auth";
import { parsePrice } from "@/lib/products";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string; field?: "code" | "value" | "maxUses" | "endsAt" };
export type PromoResult = { ok: true } | Fail;
const fail = (error: string, field?: Fail["field"]): Fail => ({ ok: false, error, field });
const GENERIC = "Une erreur est survenue. Réessayez.";

async function context() {
  const user = await getCurrentUser();
  const store = user ? await getMyStore() : null;
  return store ? { store, supabase: await createClient() } : null;
}

export async function createPromo(input: {
  code: string;
  type: "percent" | "fixed";
  value: string;
  productId: string | null;
  maxUses: string;
  endsAt: string;
}): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");

  const code = String(input.code ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return fail("3 à 32 caractères : lettres, chiffres, tiret.", "code");

  let value: number;
  if (input.type === "percent") {
    value = Number(String(input.value).replace(",", "."));
    if (!Number.isInteger(value) || value < 1 || value > 100) return fail("Pourcentage entre 1 et 100.", "value");
  } else {
    const parsed = parsePrice(String(input.value), ctx.store.currency);
    if (parsed == null || parsed <= 0) return fail("Indiquez le montant de la réduction.", "value");
    value = parsed;
  }

  const maxUses = input.maxUses.trim() ? Number(input.maxUses) : null;
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1_000_000)) return fail("Nombre d'utilisations invalide.", "maxUses");

  let endsAt: string | null = null;
  if (input.endsAt) {
    const d = new Date(`${input.endsAt}T23:59:59`);
    if (Number.isNaN(d.getTime()) || d.getTime() < Date.now()) return fail("Choisissez une date à venir.", "endsAt");
    endsAt = d.toISOString();
  }

  // Produit : il doit appartenir à la boutique (la RLS le garantit aussi).
  if (input.productId) {
    const { data } = await ctx.supabase.from("products").select("id").eq("id", input.productId).eq("store_id", ctx.store.id).maybeSingle();
    if (!data) return fail("Produit introuvable.");
  }

  const { error } = await ctx.supabase.from("promo_codes").insert({
    store_id: ctx.store.id,
    code,
    type: input.type,
    value,
    currency: input.type === "fixed" ? ctx.store.currency : null,
    product_id: input.productId || null,
    max_uses: maxUses,
    ends_at: endsAt,
  });
  if (error?.code === "23505") return fail("Ce code existe déjà dans votre boutique.", "code");
  if (error) return fail(GENERIC);
  return { ok: true };
}

export async function setPromoActive(id: string, active: boolean): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");
  const { error } = await ctx.supabase.from("promo_codes").update({ active }).eq("id", id).eq("store_id", ctx.store.id);
  return error ? fail(GENERIC) : { ok: true };
}

export async function deletePromo(id: string): Promise<PromoResult> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");
  const { error } = await ctx.supabase.from("promo_codes").delete().eq("id", id).eq("store_id", ctx.store.id);
  return error ? fail(GENERIC) : { ok: true };
}
