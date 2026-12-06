"use server";

import { updateTag } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { notifyPayout } from "@/lib/notify";
import { sanitizeRichText } from "@/lib/sanitize";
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

/* ─── Modération des produits ─────────────────────────────────────────────── */

export type ProductPreview = {
  id: string;
  name: string;
  slug: string;
  type: "file" | "course" | "service";
  status: string;
  coverUrl: string | null;
  summary: string | null;
  descriptionHtml: string;
  instructionsHtml: string;
  externalUrl: string | null;
  price: number;
  compareAt: number | null;
  currency: string;
  storeName: string;
  storeSlug: string;
  ownerEmail: string | null;
  files: { name: string; size: number }[];
  lessons: { title: string; videoUrl: string | null }[];
};

/** Aperçu d'un produit, brouillons compris (HTML nettoyé avant affichage). */
export async function getProductPreview(id: string): Promise<{ ok: true; data: ProductPreview } | { ok: false; error: string }> {
  const supabase = await guard();
  if (!supabase) return { ok: false, error: "Accès refusé." };
  const { data, error } = await supabase.rpc("admin_product", { p_product: id });
  if (error || !data) return { ok: false, error: error?.message ?? "Produit introuvable." };
  const p = data as Record<string, unknown>;
  const html = (v: unknown) => {
    const s = typeof v === "string" ? v : "";
    if (!s) return "";
    return /<[a-z][\s\S]*>/i.test(s) ? sanitizeRichText(s) : s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!).replace(/\n/g, "<br>");
  };
  return {
    ok: true,
    data: {
      id: String(p.id),
      name: String(p.name ?? ""),
      slug: String(p.slug ?? ""),
      type: p.type as ProductPreview["type"],
      status: String(p.status ?? ""),
      coverUrl: (p.cover_url as string | null) ?? null,
      summary: (p.summary as string | null) ?? null,
      descriptionHtml: html(p.description),
      instructionsHtml: html(p.instructions),
      externalUrl: (p.external_url as string | null) ?? null,
      price: Number(p.price_amount ?? 0),
      compareAt: p.compare_at_amount == null ? null : Number(p.compare_at_amount),
      currency: String(p.currency ?? "XOF"),
      storeName: String(p.store_name ?? ""),
      storeSlug: String(p.store_slug ?? ""),
      ownerEmail: (p.owner_email as string | null) ?? null,
      files: ((p.files as { name: string; size: number }[]) ?? []).map((f) => ({ name: f.name, size: Number(f.size ?? 0) })),
      lessons: ((p.lessons as { title: string; video_url: string | null }[]) ?? []).map((l) => ({ title: l.title, videoUrl: l.video_url })),
    },
  };
}

/** Retirer de la vente (brouillon) ou remettre en ligne. */
export async function setProductStatus(id: string, storeSlug: string, status: "published" | "draft"): Promise<AdminResult> {
  const supabase = await guard();
  if (!supabase) return fail("Accès refusé.");
  const { error } = await supabase.rpc("admin_set_product_status", { p_product: id, p_status: status });
  if (error) return fail(error.message);
  updateTag(storeTag(storeSlug));
  return { ok: true };
}
