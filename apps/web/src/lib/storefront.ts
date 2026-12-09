import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_BUY_BUTTON_STYLE, isBuyButtonStyle, type BuyButtonStyle } from "@/lib/buy-button";
import { fromStoredPricing, type ProductType } from "@/lib/products";
import { backgroundOk, DEFAULT_BG } from "@/lib/theme";
import { sanitizeRichText } from "@/lib/sanitize";
import { createPublicClient } from "@/lib/supabase/public";

/*
 * Données de la boutique publique. Lues sans session (client anonyme, RLS),
 * mises en cache et invalidées par étiquette dès que le vendeur modifie
 * sa boutique ou un produit (voir storeTag).
 */

/** Étiquette de cache d'une boutique : produits, page d'accueil, pages produit. */
export const storeTag = (slug: string) => `store:${slug}`;

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

export type PublicStore = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  accentColor: string;
  currency: string;
  country: string | null;
  metaPixelId: string | null;
  buyButtonStyle: BuyButtonStyle;
  bgColor: string;
  /** Autres produits de la boutique en bas des pages produit (désactivé par défaut). */
  showOtherProducts: boolean;
};

export type PublicProductCard = {
  id: string;
  slug: string;
  type: ProductType;
  name: string;
  summary: string | null;
  coverUrl: string | null;
  base: number;
  promo: number | null;
  currency: string;
};

export type ProductOutline = {
  files: { name: string; size: number; mime: string | null }[];
  modules: { title: string; lessons: { title: string; duration: number | null; preview: boolean }[] }[];
};

export type PublicProduct = PublicProductCard & {
  /** HTML déjà nettoyé, prêt à afficher. */
  descriptionHtml: string;
  /** Fond propre à la page du produit (et de son paiement) ; null = fond de la boutique. */
  pageBg: string | null;
  outline: ProductOutline;
};

const STORE_FIELDS = "id, slug, name, description, logo_url, accent_color, currency, country, meta_pixel_id, buy_button_style, bg_color, show_other_products";
const CARD_FIELDS = "id, slug, type, name, summary, cover_url, price_amount, compare_at_amount, currency";

type StoreRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  accent_color: string;
  currency: string;
  country: string | null;
  meta_pixel_id: string | null;
  buy_button_style: string | null;
  bg_color: string | null;
  show_other_products: boolean | null;
};

type CardRow = {
  id: string;
  slug: string;
  type: ProductType;
  name: string;
  summary: string | null;
  cover_url: string | null;
  price_amount: number;
  compare_at_amount: number | null;
  currency: string;
};

function toStore(r: StoreRow): PublicStore {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    logoUrl: r.logo_url,
    accentColor: r.accent_color,
    currency: r.currency,
    country: r.country,
    metaPixelId: r.meta_pixel_id,
    buyButtonStyle: isBuyButtonStyle(r.buy_button_style) ? r.buy_button_style : DEFAULT_BUY_BUTTON_STYLE,
    bgColor: backgroundOk(r.bg_color ?? "") ? r.bg_color! : DEFAULT_BG,
    showOtherProducts: r.show_other_products === true,
  };
}

function toCard(r: CardRow): PublicProductCard {
  const pricing = fromStoredPricing(Number(r.price_amount), r.compare_at_amount == null ? null : Number(r.compare_at_amount));
  return {
    id: r.id,
    slug: r.slug,
    type: r.type,
    name: r.name,
    summary: r.summary,
    coverUrl: r.cover_url,
    base: pricing.base,
    promo: pricing.promo,
    currency: r.currency,
  };
}

/** Boutique active et ses produits en ligne, ou null. */
export async function getStorefront(slug: string): Promise<{ store: PublicStore; products: PublicProductCard[] } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(storeTag(slug));
  if (!SLUG_RE.test(slug)) return null;

  const supabase = createPublicClient();
  const { data: store } = await supabase.from("stores").select(STORE_FIELDS).eq("slug", slug).eq("status", "active").maybeSingle();
  if (!store) return null;

  const { data: products } = await supabase
    .from("products")
    .select(CARD_FIELDS)
    .eq("store_id", store.id)
    .eq("status", "published")
    .order("position", { ascending: true })
    .order("published_at", { ascending: false });

  return { store: toStore(store as StoreRow), products: ((products ?? []) as CardRow[]).map(toCard) };
}

/** Produit en ligne d'une boutique active, avec son contenu public, ou null. */
export async function getStoreProduct(storeSlug: string, productSlug: string): Promise<PublicProduct | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(storeTag(storeSlug));
  if (!SLUG_RE.test(storeSlug) || !SLUG_RE.test(productSlug)) return null;

  const front = await getStorefront(storeSlug);
  if (!front) return null;

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("products")
    .select(`${CARD_FIELDS}, description, page_bg_color`)
    .eq("store_id", front.store.id)
    .eq("slug", productSlug)
    .eq("status", "published")
    .maybeSingle();
  if (!data) return null;

  const { data: outline } = await supabase.rpc("public_product_outline", { p_product: data.id });
  const row = data as CardRow & { description: string | null; page_bg_color: string | null };

  return {
    ...toCard(row),
    // Déjà nettoyé à l'enregistrement ; on renettoie par sécurité avant d'afficher.
    descriptionHtml: row.description ? sanitizeRichText(row.description) : "",
    pageBg: row.page_bg_color && backgroundOk(row.page_bg_color) ? row.page_bg_color : null,
    outline: (outline as ProductOutline | null) ?? { files: [], modules: [] },
  };
}
