"use server";

import { refresh, updateTag } from "next/cache";
import { isAdmin } from "@/lib/admin";
import type { StoreStatus } from "@/lib/admin-data";
import { notifyPayout } from "@/lib/notify";
import type { ProductStatus } from "@/lib/products";
import { sanitizeRichText } from "@/lib/sanitize";
import { storeTag } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";

export type AdminResult = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

const DENIED = "Accès refusé. Reconnectez-vous.";

/** La base explique ses refus en français (« Retrait introuvable ou déjà traité ») ; le reste est une panne. */
const reasonOf = (error: { code?: string; message: string }) => (error.code === "P0001" ? error.message : "Une erreur est survenue. Réessayez.");

async function guard() {
  return (await isAdmin()) ? await createClient() : null;
}

/* ─── Retraits ────────────────────────────────────────────────────────────── */

async function onPayout(fn: string, id: string, params: Record<string, string> = {}): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail(DENIED);
  const { error } = await supabase.rpc(fn, { p_payout_id: id, ...params });
  if (error) return fail(reasonOf(error));
  notifyPayout(id);
  refresh();
  return { ok: true };
}

/** Bloque la demande : le vendeur ne peut plus l'annuler pendant qu'on envoie l'argent. */
export async function approvePayout(id: string): Promise<AdminResult> {
  return onPayout("admin_approve_payout", id);
}

/** Argent envoyé, avec la référence de la transaction. Définitif. */
export async function markPayoutPaid(id: string, reference: string): Promise<AdminResult> {
  const ref = String(reference ?? "").trim().slice(0, 120);
  if (ref.length < 3) return fail("Indiquez la référence de l'envoi.");
  return onPayout("admin_mark_payout_paid", id, { p_provider_reference: ref });
}

/** Refus : le montant revient sur le solde du vendeur, qui lit le motif dans ses retraits. */
export async function rejectPayout(id: string, reason: string): Promise<AdminResult> {
  const why = String(reason ?? "").trim().slice(0, 300);
  if (why.length < 3) return fail("Indiquez le motif du refus.");
  return onPayout("admin_reject_payout", id, { p_reason: why });
}

/* ─── Boutiques ───────────────────────────────────────────────────────────── */

/** Suspendue, une boutique ne s'ouvre plus, n'encaisse plus et ne peut plus retirer. */
export async function setStoreStatus(storeId: string, slug: string, status: Exclude<StoreStatus, "closed">): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail(DENIED);
  const { error } = await supabase.rpc("admin_set_store_status", { p_store_id: storeId, p_status: status });
  if (error) return fail(reasonOf(error));
  updateTag(storeTag(slug));
  return { ok: true };
}

/* ─── Modération des produits ─────────────────────────────────────────────── */

/** Ce que le produit contient, pour décider s'il peut rester en vente. */
export type ProductContent = {
  summary: string | null;
  descriptionHtml: string;
  instructionsHtml: string;
  externalUrl: string | null;
  ownerEmail: string | null;
  files: { name: string; size: number }[];
  lessons: { title: string; videoUrl: string | null }[];
};

/** Contenu d'un produit, brouillons compris (HTML nettoyé avant affichage). */
export async function getProductContent(id: string): Promise<{ ok: true; data: ProductContent } | { ok: false; error: string }> {
  const supabase = await guard();
  if (!supabase) return fail(DENIED);
  const { data, error } = await supabase.rpc("admin_product", { p_product: id });
  if (error) return fail(reasonOf(error));
  if (!data) return fail("Produit introuvable.");
  const p = data as Record<string, unknown>;
  const html = (v: unknown) => {
    const s = typeof v === "string" ? v : "";
    if (!s) return "";
    return /<[a-z][\s\S]*>/i.test(s) ? sanitizeRichText(s) : s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!).replace(/\n/g, "<br>");
  };
  return {
    ok: true,
    data: {
      summary: (p.summary as string | null) ?? null,
      descriptionHtml: html(p.description),
      instructionsHtml: html(p.instructions),
      externalUrl: (p.external_url as string | null) ?? null,
      ownerEmail: (p.owner_email as string | null) ?? null,
      files: ((p.files as { name: string; size: number }[]) ?? []).map((f) => ({ name: f.name, size: Number(f.size ?? 0) })),
      lessons: ((p.lessons as { title: string; video_url: string | null }[]) ?? []).map((l) => ({ title: l.title, videoUrl: l.video_url })),
    },
  };
}

/** Retirer de la vente (brouillon) ou remettre en ligne. */
export async function setProductStatus(id: string, storeSlug: string, status: Exclude<ProductStatus, "archived">): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail(DENIED);
  const { error } = await supabase.rpc("admin_set_product_status", { p_product: id, p_status: status });
  if (error) return fail(reasonOf(error));
  updateTag(storeTag(storeSlug));
  return { ok: true };
}
