import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_BUY_BUTTON_STYLE, isBuyButtonStyle, type BuyButtonStyle } from "@/lib/buy-button";
import { fromStoredPricing, type ProductType } from "@/lib/products";
import { coverLook, imageSize, type CoverLook } from "@/lib/image-info";
import { CONTENT_SIZES, LARGE_WIDTHS, picturePath, pictureSources } from "@/lib/picture";
import { ratingOf, type PublicReview, type Rating, type Reviews } from "@/lib/reviews";
import { layoutRichText, richTextImages, type RichImage } from "@/lib/rich-text";
import { backgroundOk, DEFAULT_BG } from "@/lib/theme";
import { sanitizeRichText } from "@/lib/sanitize";
import { OWN_HOST } from "@/lib/storefront-path";
import { createPublicClient } from "@/lib/supabase/public";

/*
 * Données de la boutique publique. Lues sans session (client anonyme, RLS).
 * Les pages sont écrites d'avance et servies telles quelles ; elles sont refaites dès que
 * le vendeur modifie sa boutique ou un produit (voir storeTag), sinon une fois par jour.
 */

/** Étiquette de cache d'une boutique : produits, page d'accueil, pages produit. */
export const storeTag = (slug: string) => `store:${slug}`;

const STORE_LIFE = { stale: 300, revalidate: 86_400, expire: 2_592_000 };
/** Pages préparées à chaque mise en ligne. Les autres le sont à la première visite. */
const READY_PAGES = 200;

/** Base injoignable : une erreur, surtout pas une page « introuvable » gardée jusqu'au lendemain. */
function read<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(`Boutique illisible : ${error.message}`);
  return data;
}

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
  /** Absent : personne ne l'a encore noté. */
  rating?: Rating;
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
  /** Teinte et image floue tirées de la couverture ; null sans couverture, ou si elle est hébergée ailleurs. */
  look: CoverLook | null;
  outline: ProductOutline;
  reviews: Reviews;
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

/** Avis publiés de la boutique, ou d'un seul produit. Illisibles un instant : la page s'affiche sans eux. */
async function readReviews(supabase: ReturnType<typeof createPublicClient>, args: { p_store: string; p_product?: string; p_limit?: number }) {
  const { data, error } = await supabase.rpc("public_reviews", args);
  // Sans eux, la page n'est gardée qu'une minute : la durée la plus courte l'emporte.
  if (error) cacheLife("minutes");
  const { stars, products, latest } = (data as { stars: number[]; products: Record<string, Rating>; latest: PublicReview[] } | null) ?? {
    stars: [0, 0, 0, 0, 0],
    products: {},
    latest: [],
  };
  return { products, reviews: { ...ratingOf(stars), stars, latest } satisfies Reviews };
}

/** Boutique active, ses produits en ligne et ses derniers avis, ou null. */
export async function getStorefront(slug: string): Promise<{ store: PublicStore; products: PublicProductCard[]; reviews: Reviews } | null> {
  "use cache";
  cacheLife(STORE_LIFE);
  cacheTag(storeTag(slug));
  if (!SLUG_RE.test(slug)) return null;

  const supabase = createPublicClient();
  const store = read(await supabase.from("stores").select(STORE_FIELDS).eq("slug", slug).eq("status", "active").maybeSingle());
  if (!store) return null;

  const [products, { products: ratings, reviews }] = await Promise.all([
    supabase
      .from("products")
      .select(CARD_FIELDS)
      .eq("store_id", store.id)
      .eq("status", "published")
      .order("position", { ascending: true })
      .order("published_at", { ascending: false })
      .then(read),
    readReviews(supabase, { p_store: store.id }),
  ]);

  return { store: toStore(store as StoreRow), products: ((products ?? []) as CardRow[]).map((p) => ({ ...toCard(p), rating: ratings[p.id] })), reviews };
}

/** Produit en ligne d'une boutique active, avec son contenu public, ou null. */
export async function getStoreProduct(storeSlug: string, productSlug: string): Promise<PublicProduct | null> {
  "use cache";
  cacheLife(STORE_LIFE);
  cacheTag(storeTag(storeSlug));
  if (!SLUG_RE.test(storeSlug) || !SLUG_RE.test(productSlug)) return null;

  const front = await getStorefront(storeSlug);
  if (!front) return null;

  const supabase = createPublicClient();
  const data = read(
    await supabase
      .from("products")
      .select(`${CARD_FIELDS}, description, page_bg_color`)
      .eq("store_id", front.store.id)
      .eq("slug", productSlug)
      .eq("status", "published")
      .maybeSingle(),
  );
  if (!data) return null;
  const row = data as CardRow & { description: string | null; page_bg_color: string | null };

  const [outline, { reviews }, look, descriptionHtml] = await Promise.all([
    supabase.rpc("public_product_outline", { p_product: row.id }).then(read),
    readReviews(supabase, { p_store: front.store.id, p_product: row.id, p_limit: 50 }),
    row.cover_url ? coverLook(row.cover_url) : null,
    row.description ? describe(row.description, front.store, row) : "",
  ]);
  // Couverture illisible un instant : on réessaie bientôt.
  if (row.cover_url && !look && picturePath(row.cover_url)) cacheLife("minutes");

  return {
    ...toCard(row),
    descriptionHtml,
    pageBg: row.page_bg_color && backgroundOk(row.page_bg_color) ? row.page_bg_color : null,
    look,
    outline: (outline as ProductOutline | null) ?? { files: [], modules: [] },
    reviews,
  };
}

/** Description mise en page, avec ses images en version légère et leur place réservée. */
async function describe(html: string, store: PublicStore, product: { name: string; slug: string }): Promise<string> {
  // Déjà nettoyée à l'enregistrement ; on renettoie par sécurité avant d'afficher.
  const clean = sanitizeRichText(html);
  const sources = [...new Set(richTextImages(clean))];
  const sizes = new Map(await Promise.all(sources.map(async (src) => [src, await imageSize(src)] as const)));
  return layoutRichText(clean, {
    store,
    product,
    image: ({ src, alt }: RichImage) => {
      const size = sizes.get(src);
      const place = size ? ` width="${size.width}" height="${size.height}"` : "";
      const formats = pictureSources(src, LARGE_WIDTHS).map((s) => `<source type="${s.type}" srcset="${s.srcSet}" sizes="${CONTENT_SIZES}">`);
      return `<picture>${formats.join("")}<img src="${attr(src)}" alt="${attr(alt)}"${place} loading="lazy" decoding="async"></picture>`;
    },
  });
}

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Paramètres des pages à préparer : les boutiques actives, puis leurs produits en ligne, sur leur propre adresse. */
export async function storePages(): Promise<{ stores: { store: string }[]; products: { store: string; product: string }[] }> {
  const supabase = createPublicClient();
  const [stores, products] = await Promise.all([
    supabase.from("stores").select("id, slug").eq("status", "active").order("created_at", { ascending: false }).limit(READY_PAGES),
    supabase.from("products").select("slug, store_id").eq("status", "published").order("published_at", { ascending: false }).limit(READY_PAGES),
  ]);
  const slugs = new Map((stores.data ?? []).map((s) => [s.id, s.slug]));
  const found = {
    stores: [...slugs.values()].map((slug) => ({ store: OWN_HOST + slug })),
    products: (products.data ?? []).flatMap((p) => (slugs.has(p.store_id) ? [{ store: OWN_HOST + slugs.get(p.store_id), product: p.slug as string }] : [])),
  };
  // Next veut au moins une page : sans boutique (ou sans base), une page « introuvable » fait l'affaire.
  return {
    stores: found.stores.length > 0 ? found.stores : [{ store: `${OWN_HOST}www` }],
    products: found.products.length > 0 ? found.products : [{ store: `${OWN_HOST}www`, product: "aucun" }],
  };
}
