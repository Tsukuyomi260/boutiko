"use server";

import { updateTag } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { notifyPayout } from "@/lib/notify";
import { storeTag } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";

export type AdminResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): AdminResult => ({ ok: false, error });

async function guard() {
  return (await isAdmin()) ? await createClient() : null;
}

export async function approvePayout(id: string): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail("Accès refusé.");
  const { error } = await supabase.rpc("admin_approve_payout", { p_payout_id: id });
  if (error) return fail(error.message);
  await notifyPayout(id);
  return { ok: true };
}

/** Argent envoyé (depuis le tableau de bord SasPay ou l'opérateur) : référence de la transaction. */
export async function markPayoutPaid(id: string, reference: string): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail("Accès refusé.");
  const ref = reference.trim().slice(0, 120);
  if (ref.length < 3) return fail("Indiquez la référence de l'envoi.");
  const { error } = await supabase.rpc("admin_mark_payout_paid", { p_payout_id: id, p_provider_reference: ref });
  if (error) return fail(error.message);
  await notifyPayout(id);
  return { ok: true };
}

export async function rejectPayout(id: string, reason: string): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail("Accès refusé.");
  const why = reason.trim().slice(0, 300);
  if (why.length < 3) return fail("Indiquez le motif (il est envoyé au vendeur).");
  const { error } = await supabase.rpc("admin_reject_payout", { p_payout_id: id, p_reason: why });
  if (error) return fail(error.message);
  await notifyPayout(id);
  return { ok: true };
}

export async function setStoreStatus(storeId: string, slug: string, status: "active" | "suspended"): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail("Accès refusé.");
  const { error } = await supabase.rpc("admin_set_store_status", { p_store_id: storeId, p_status: status });
  if (error) return fail(error.message);
  updateTag(storeTag(slug));
  return { ok: true };
}
