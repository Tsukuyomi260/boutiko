"use server";

import { updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  isHttpsUrl,
  LESSON_TITLE_MAX,
  PRICE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_SUMMARY_MAX,
  toStoredPricing,
  type ProductType,
} from "@/lib/products";
import { sanitizeRichText } from "@/lib/sanitize";
import { backgroundOk } from "@/lib/theme";
import { slugify } from "@/lib/slug";
import { storeTag } from "@/lib/storefront";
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

async function context(): Promise<Ctx | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Votre session a expiré. Reconnectez-vous.");
  const store = await getMyStore();
  if (!store) return fail("Créez d'abord votre boutique.");
  return { store, supabase: await createClient() };
}

/** La boutique publique se met à jour tout de suite après une modification. */
function touch(ctx: Ctx) {
  updateTag(storeTag(ctx.store.slug));
}

/** Vérifie que le produit appartient bien à la boutique du vendeur. */
async function ownProduct(ctx: Ctx, productId: string) {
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
  ctx: Ctx,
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
  /** Prix de base (unités minimales). */
  basePrice: number | null;
  /** Prix promotionnel, payé par l'acheteur s'il est renseigné. */
  promoPrice: number | null;
  summary: string;
  coverUrl: string | null;
};

type Ctx = { store: MyStore; supabase: Awaited<ReturnType<typeof createClient>> };

/** Contrôle nom, prix, résumé et image ; renvoie les colonnes à enregistrer. */
function validateBasics(ctx: Ctx, input: Omit<BasicsInput, "productId" | "type">) {
  const name = str(input.name).replace(/\s+/g, " ");
  if (name.length < 2) return fail("Donnez un nom à votre produit.", "name");
  if (name.length > PRODUCT_NAME_MAX) return fail(`${PRODUCT_NAME_MAX} caractères au maximum.`, "name");

  const base = input.basePrice;
  if (base == null || !Number.isInteger(base) || base < 0) return fail("Indiquez un prix, ou 0 si c'est gratuit.", "base");
  if (base > PRICE_MAX) return fail("Ce prix semble trop élevé. Vérifiez-le.", "base");

  const promo = input.promoPrice;
  if (promo != null && (!Number.isInteger(promo) || promo < 0 || promo >= base)) {
    return fail("Le prix promotionnel doit être plus bas que le prix de base.", "promo");
  }

  const summary = str(input.summary);
  if (summary.length > PRODUCT_SUMMARY_MAX) return fail(`${PRODUCT_SUMMARY_MAX} caractères au maximum.`, "summary");

  const coverPrefix = `${supabaseEnv().url}/storage/v1/object/public/public-assets/${ctx.store.id}/`;
  const coverUrl = input.coverUrl ? str(input.coverUrl) : null;
  if (coverUrl && !coverUrl.startsWith(coverPrefix)) return fail("Image invalide. Envoyez-la de nouveau.");

  return {
    name,
    ...toStoredPricing(base, promo),
    summary: summary || null,
    cover_url: coverUrl,
    currency: ctx.store.currency,
  };
}

/** Description riche : nettoyée côté serveur, quoi qu'envoie le navigateur. */
function cleanDescription(raw: string) {
  const html = sanitizeRichText(str(raw));
  if (html.length > PRODUCT_DESCRIPTION_MAX) return fail("Description trop longue. Raccourcissez-la un peu.", "description");
  const empty = html.replace(/<(?!img|iframe)[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";
  return { description: empty ? null : html };
}

/** Étape « Infos » : crée le brouillon, ou le met à jour si on revient en arrière. */
export async function saveProductBasics(
  input: BasicsInput,
): Promise<ActionResult<{ productId: string; slug: string }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;

  if (!["file", "course", "service"].includes(input.type)) return fail("Choisissez un type de produit.");
  const checked = validateBasics(ctx, input);
  if ("ok" in checked) return checked;
  const name = checked.name;
  const values = { ...checked, type: input.type };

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
    touch(ctx);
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
  touch(ctx);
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
  touch(ctx);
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
  touch(ctx);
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
  touch(ctx);
  return { ok: true, data: null };
}

/**
 * Instructions après achat (affichées sur la page d'accès de l'acheteur).
 * Texte riche nettoyé ; le texte simple (ancien format) est gardé tel quel.
 */
function cleanInstructions(raw: string | undefined, required: boolean): { delivery_instructions: string | null } | Fail {
  const value = str(raw);
  const plain = value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (required && plain.length < 10) return fail("Expliquez en une phrase ce qui se passe après le paiement.", "instructions");
  if (!plain && !/<img[\s>/]/i.test(value)) return { delivery_instructions: null };
  const html = /<[a-z][\s\S]*>/i.test(value) ? sanitizeRichText(value) : value;
  if (html.length > 20_000) return fail("Instructions trop longues : raccourcissez-les un peu.", "instructions");
  return { delivery_instructions: html };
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
  const instructions = cleanInstructions(input.instructions, true);
  if ("ok" in instructions) return instructions;

  const { error } = await ctx.supabase
    .from("products")
    .update({ external_url: externalUrl || null, ...instructions })
    .eq("id", product.id)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  touch(ctx);
  return { ok: true, data: null };
}

/** Dernière étape : description, puis publication (ou brouillon). */
export async function finishProduct(input: {
  productId: string;
  description: string;
  publish: boolean;
  /** Instructions après achat (fichier, formation ; le service les donne à l'étape précédente). */
  instructions?: string;
}): Promise<ActionResult<{ productSlug: string; storeSlug: string }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product) return fail("Produit introuvable. Rechargez la page.");

  const cleaned = cleanDescription(input.description);
  if ("ok" in cleaned) return cleaned;
  const afterPurchase = input.instructions !== undefined && product.type !== "service" ? cleanInstructions(input.instructions, false) : null;
  if (afterPurchase && "ok" in afterPurchase) return afterPurchase;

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
      description: cleaned.description,
      ...(afterPurchase ?? {}),
      ...(input.publish ? { status: "published", published_at: new Date().toISOString() } : {}),
    })
    .eq("id", product.id)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  touch(ctx);
  return { ok: true, data: { productSlug: product.slug, storeSlug: ctx.store.slug } };
}

/** Vérifie qu'un produit a de quoi être livré avant la mise en ligne. */
async function deliveryMissing(ctx: Ctx, productId: string, type: ProductType, instructions?: string | null) {
  if (type === "file") {
    const { count } = await ctx.supabase
      .from("product_files")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId);
    return count ? null : "Ajoutez au moins un fichier avant de mettre en ligne.";
  }
  if (type === "course") {
    const { count } = await ctx.supabase
      .from("course_lessons")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId);
    return count ? null : "Ajoutez au moins une leçon avant de mettre en ligne.";
  }
  return instructions && instructions.length >= 10 ? null : "Expliquez ce qui se passe après le paiement.";
}

/** Page « Modifier » : enregistre tout d'un coup. */
export async function updateProduct(input: {
  productId: string;
  name: string;
  basePrice: number | null;
  promoPrice: number | null;
  summary: string;
  coverUrl: string | null;
  description: string;
  externalUrl?: string;
  instructions?: string;
  /** Fond de la page produit (couleur claire) ; null = fond de la boutique. */
  pageBgColor?: string | null;
  status: "published" | "draft";
}): Promise<ActionResult<{ slug: string; status: "published" | "draft" }>> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const product = await ownProduct(ctx, input.productId);
  if (!product || product.status === "archived") return fail("Produit introuvable. Rechargez la page.");

  const checked = validateBasics(ctx, input);
  if ("ok" in checked) return checked;
  const cleaned = cleanDescription(input.description);
  if ("ok" in cleaned) return cleaned;

  // Instructions après achat et lien de contact : tous les types (obligatoires pour un service).
  const externalUrl = str(input.externalUrl);
  if (externalUrl && !isHttpsUrl(externalUrl)) {
    return fail("Collez un lien complet, par exemple https://wa.me/22990000000", "externalUrl");
  }
  const instructions = cleanInstructions(input.instructions, product.type === "service");
  if ("ok" in instructions) return instructions;
  const afterPurchase = { external_url: externalUrl || null, ...instructions };
  const pageBg = input.pageBgColor ? String(input.pageBgColor).toUpperCase() : null;
  if (pageBg && !backgroundOk(pageBg)) return fail("Ce fond est trop foncé : le texte de la page serait difficile à lire.");

  if (input.status === "published") {
    const missing = await deliveryMissing(ctx, product.id, product.type, instructions.delivery_instructions);
    if (missing) return fail(missing);
  }

  // L'adresse du produit ne change plus une fois publié : les liens partagés restent valides.
  const slug = product.status === "draft" && input.status === "draft" ? await uniqueProductSlug(ctx, checked.name, product.id) : product.slug;

  const { error } = await ctx.supabase
    .from("products")
    .update({
      ...checked,
      ...cleaned,
      ...afterPurchase,
      ...(input.pageBgColor !== undefined ? { page_bg_color: pageBg } : {}),
      slug,
      status: input.status,
      ...(input.status === "published" && product.status !== "published" ? { published_at: new Date().toISOString() } : {}),
    })
    .eq("id", product.id)
    .eq("store_id", ctx.store.id);
  if (error) return fail(GENERIC);
  touch(ctx);
  return { ok: true, data: { slug, status: input.status } };
}

/**
 * « Supprimer » : le produit est archivé (retiré de la boutique et de la liste).
 * Les commandes passées gardent leur historique, les acheteurs gardent l'accès.
 */
export async function archiveProduct(input: { productId: string }): Promise<ActionResult> {
  const ctx = await context();
  if ("ok" in ctx) return ctx;
  const { data, error } = await ctx.supabase
    .from("products")
    .update({ status: "archived" })
    .eq("id", input.productId)
    .eq("store_id", ctx.store.id)
    .select("id")
    .maybeSingle();
  if (error) return fail(GENERIC);
  if (!data) return fail("Produit introuvable.");
  touch(ctx);
  return { ok: true, data: null };
}
