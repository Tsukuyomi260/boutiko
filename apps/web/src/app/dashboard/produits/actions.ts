"use server";

import { getCurrentUser } from "@/lib/auth";
import {
  isHttpsUrl,
  LESSON_TITLE_MAX,
  PRICE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_SUMMARY_MAX,
  type ProductType,
} from "@/lib/products";
import { slugify } from "@/lib/slug";
import { getMyStore, type MyStore } from "@/lib/store";
import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Produits du vendeur. Chaque action revérifie l'utilisateur et sa boutique ;
 * toutes les requêtes sont filtrées sur sa boutique, et la RLS le garantit aussi.
 */

type Fail = { ok: false; error: string; field?: string };
export type ActionResult<T = null> = { ok: true; data: T } | Fail;

const fail = (error: string, field?: string): Fail => ({ ok: false, error, field });
const GENERIC = "Une erreur est survenue. Vérifiez votre connexion puis réessayez.";
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function context(): Promise<{ store: MyStore; supabase: Awaited<ReturnType<typeof createClient>> } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Votre session a expiré. Reconnectez-vous.");
  const store = await getMyStore();
  if (!store) return fail("Créez d'abord votre boutique.");
  return { store, supabase: await createClient() };
}

/** Vérifie que le produit appartient bien à la boutique du vendeur. */
async function ownProduct(ctx: { store: MyStore; supabase: Awaited<ReturnType<typeof createClient>> }, productId: string) {
  const { data } = await ctx.supabase
    .from("products")
    .select("id, type, slug, status")
    .eq("id", productId)
    .eq("store_id", ctx.store.id)
    .maybeSingle();
  return data as { id: string; type: ProductType; slug: string; status: string } | null;
}

/** Adresse unique du produit dans la boutique : guide-couture, guide-couture-2… */
async function uniqueProductSlug(
  ctx: { store: MyStore; supabase: Awaited<ReturnType<typeof createClient>> },
  name: string,
  exceptId?: string,
) {
  const base = slugify(name).slice(0, 90).replace(/-+$/, "") || "produit";
  const { data } = await ctx.supabase
    .from("products")
    .select("id, slug")
    .eq("store_id", ctx.store.id)
    .like("slug", `${base}%`);
  const taken = new Set((data ?? []).filter((p) => p.id !== exceptId).map((p) => p.slug as string));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

export type BasicsInput = {
  productId?: string | null;
  type: ProductType;
  name: string;
  price: number | null;
  compareAt: number | null;
  summary: string;
  coverUrl: string | null;
};

/** Étape « Infos » : crée le brouillon, ou le met à jour si on revient en arrière. */
export async function saveProductBasics(
  input: BasicsInput,
): Promise<ActionResult<{ productId: string; slug: string }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;

  if (!["file", "course", "service"].includes(input.type)) return fail("Choisissez un type de produit.");

  const name = str(input.name).replace(/\s+/g, " ");
  if (name.length < 2) return fail("Donnez un nom à votre produit.", "name");
  if (name.length > PRODUCT_NAME_MAX) return fail(`${PRODUCT_NAME_MAX} caractères au maximum.`, "name");

  const price = input.price;
  if (price == null || !Number.isInteger(price) || price < 0) return fail("Indiquez un prix, ou 0 si c'est gratuit.", "price");
  if (price > PRICE_MAX) return fail("Ce prix semble trop élevé. Vérifiez-le.", "price");

  const compareAt = input.compareAt;
  if (compareAt != null && (!Number.isInteger(compareAt) || compareAt <= price)) {
    return fail("Le prix barré doit être plus élevé que le prix de vente.", "compareAt");
  }

  const summary = str(input.summary);
  if (summary.length > PRODUCT_SUMMARY_MAX) return fail(`${PRODUCT_SUMMARY_MAX} caractères au maximum.`, "summary");

  const coverPrefix = `${supabaseEnv().url}/storage/v1/object/public/public-assets/${ctx.store.id}/`;
  const coverUrl = input.coverUrl ? str(input.coverUrl) : null;
  if (coverUrl && !coverUrl.startsWith(coverPrefix)) return fail("Image invalide. Envoyez-la de nouveau.");

  const values = {
    type: input.type,
    name,
    price_amount: price,
    compare_at_amount: compareAt,
    summary: summary || null,
    cover_url: coverUrl,
    currency: ctx.store.currency,
  };

  if (input.productId) {
    const existing = await ownProduct(ctx, input.productId);
    if (!existing) return fail("Produit introuvable. Rechargez la page.");
    const slug = existing.status === "draft" ? await uniqueProductSlug(ctx, name, existing.id) : existing.slug;
    const { error } = await ctx.supabase
      .from("products")
      .update({ ...values, slug })
      .eq("id", existing.id)
      .eq("store_id", ctx.store.id);
    if (error) return fail(GENERIC);
    return { ok: true, data: { productId: existing.id, slug } };
  }

  // Deux essais : si un autre onglet a pris la même adresse entre-temps.
  for (let attempt = 0; attempt < 2; attempt++) {
    const slug = await uniqueProductSlug(ctx, name);
    const { data, error } = await ctx.supabase
      .from("products")
      .insert({ ...values, slug, store_id: ctx.store.id, status: "draft" })
      .select("id, slug")
      .single();
    if (!error && data) return { ok: true, data: { productId: data.id as string, slug: data.slug as string } };
    if (error?.code !== "23505") return fail(GENERIC);
  }
  return fail(GENERIC);
}

/** Enregistre un fichier déjà déposé dans le stockage privé. */
export async function addProductFile(input: {
  productId: string;
  path: string;
  fileName: string;
  mimeType: string | null;
  size: number;
}): Promise<ActionResult<{ id: string }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product) return fail("Produit introuvable. Rechargez la page.");

  const path = str(input.path);
  if (!path.startsWith(`${ctx.store.id}/${product.id}/`) || path.includes("..")) return fail("Fichier invalide.");

  const { count } = await ctx.supabase
    .from("product_files")
    .select("id", { count: "exact", head: true })
    .eq("product_id", product.id);

  const { data, error } = await ctx.supabase
    .from("product_files")
    .insert({
      product_id: product.id,
      store_id: ctx.store.id,
      storage_path: path,
      file_name: str(input.fileName).slice(0, 200) || "fichier",
      mime_type: input.mimeType ? str(input.mimeType).slice(0, 120) : null,
      size_bytes: Number.isFinite(input.size) && input.size >= 0 ? Math.round(input.size) : null,
      position: count ?? 0,
    })
    .select("id")
    .single();
  if (error || !data) return fail(GENERIC);
  return { ok: true, data: { id: data.id as string } };
}

export async function removeProductFile(input: { fileId: string }): Promise<ActionResult> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const { data: file } = await ctx.supabase
    .from("product_files")
    .select("id, storage_path")
    .eq("id", input.fileId)
    .eq("store_id", ctx.store.id)
    .maybeSingle();
  if (!file) return { ok: true, data: null };

  await ctx.supabase.storage.from("product-files").remove([file.storage_path as string]);
  const { error } = await ctx.supabase.from("product_files").delete().eq("id", file.id).eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  return { ok: true, data: null };
}

export type LessonRow = { id: string; title: string; videoUrl: string | null; hasText: boolean };

/** Formation : ajoute une leçon (un module « Contenu » est créé au besoin). */
export async function addLesson(input: {
  productId: string;
  title: string;
  videoUrl: string;
  content: string;
}): Promise<ActionResult<LessonRow>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product || product.type !== "course") return fail("Formation introuvable. Rechargez la page.");

  const title = str(input.title).replace(/\s+/g, " ");
  if (title.length < 2) return fail("Donnez un titre à la leçon.", "lessonTitle");
  if (title.length > LESSON_TITLE_MAX) return fail(`${LESSON_TITLE_MAX} caractères au maximum.`, "lessonTitle");

  const videoUrl = str(input.videoUrl);
  if (videoUrl && !isHttpsUrl(videoUrl)) {
    return fail("Collez un lien complet, par exemple https://youtu.be/…", "lessonVideo");
  }
  const content = str(input.content).slice(0, 20000);
  if (!videoUrl && !content) return fail("Ajoutez une vidéo ou un texte à la leçon.", "lessonVideo");

  let { data: mod } = await ctx.supabase
    .from("course_modules")
    .select("id")
    .eq("product_id", product.id)
    .order("position")
    .limit(1)
    .maybeSingle();
  if (!mod) {
    const created = await ctx.supabase
      .from("course_modules")
      .insert({ product_id: product.id, store_id: ctx.store.id, title: "Contenu", position: 0 })
      .select("id")
      .single();
    if (created.error || !created.data) return fail(GENERIC);
    mod = created.data;
  }

  const { count } = await ctx.supabase
    .from("course_lessons")
    .select("id", { count: "exact", head: true })
    .eq("product_id", product.id);

  const { data, error } = await ctx.supabase
    .from("course_lessons")
    .insert({
      module_id: mod.id,
      product_id: product.id,
      store_id: ctx.store.id,
      title,
      video_url: videoUrl || null,
      content: content || null,
      position: count ?? 0,
    })
    .select("id")
    .single();
  if (error || !data) return fail(GENERIC);
  return { ok: true, data: { id: data.id as string, title, videoUrl: videoUrl || null, hasText: Boolean(content) } };
}

export async function removeLesson(input: { lessonId: string }): Promise<ActionResult> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const { error } = await ctx.supabase
    .from("course_lessons")
    .delete()
    .eq("id", input.lessonId)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  return { ok: true, data: null };
}

/** Service : lien de contact / réservation et consignes après paiement. */
export async function saveServiceDetails(input: {
  productId: string;
  externalUrl: string;
  instructions: string;
}): Promise<ActionResult> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product || product.type !== "service") return fail("Service introuvable. Rechargez la page.");

  const externalUrl = str(input.externalUrl);
  if (externalUrl && !isHttpsUrl(externalUrl)) {
    return fail("Collez un lien complet, par exemple https://wa.me/22990000000", "externalUrl");
  }
  const instructions = str(input.instructions);
  if (instructions.length < 10) {
    return fail("Expliquez en une phrase ce qui se passe après le paiement.", "instructions");
  }

  const { error } = await ctx.supabase
    .from("products")
    .update({ external_url: externalUrl || null, delivery_instructions: instructions.slice(0, 2000) })
    .eq("id", product.id)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  return { ok: true, data: null };
}

/** Dernière étape : description, puis publication (ou brouillon). */
export async function finishProduct(input: {
  productId: string;
  description: string;
  publish: boolean;
}): Promise<ActionResult<{ productSlug: string; storeSlug: string }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product) return fail("Produit introuvable. Rechargez la page.");

  const description = str(input.description);
  if (description.length > PRODUCT_DESCRIPTION_MAX) {
    return fail(`${PRODUCT_DESCRIPTION_MAX} caractères au maximum.`, "description");
  }

  if (input.publish) {
    // Rien à vendre sans contenu : l'acheteur doit recevoir quelque chose.
    if (product.type === "file") {
      const { count } = await ctx.supabase
        .from("product_files")
        .select("id", { count: "exact", head: true })
        .eq("product_id", product.id);
      if (!count) return fail("Ajoutez au moins un fichier avant de publier.");
    } else if (product.type === "course") {
      const { count } = await ctx.supabase
        .from("course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("product_id", product.id);
      if (!count) return fail("Ajoutez au moins une leçon avant de publier.");
    }
  }

  const { error } = await ctx.supabase
    .from("products")
    .update({
      description: description || null,
      ...(input.publish ? { status: "published", published_at: new Date().toISOString() } : {}),
    })
    .eq("id", product.id)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  return { ok: true, data: { productSlug: product.slug, storeSlug: ctx.store.slug } };
}
