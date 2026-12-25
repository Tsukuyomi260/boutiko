/**
 * Adresse de boutique : studio-awa.boutiko.site.
 * Mêmes règles que la contrainte SQL de public.stores.slug.
 */

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

/** Sous-domaines réservés (doit rester aligné avec la migration SQL). */
export const RESERVED_SLUGS = new Set([
  "www", "app", "api", "admin", "dashboard", "mail", "email", "smtp", "ftp",
  "support", "help", "aide", "blog", "docs", "status", "cdn", "assets", "static",
  "media", "img", "boutiko", "checkout", "pay", "paiement", "secure", "login",
  "auth", "account", "compte", "store", "shop", "boutique", "test", "dev", "staging",
]);

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

/** « Studio Àwa & Co » → « studio-awa-co ». */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** Nettoie une saisie manuelle de l'adresse, sans couper le tiret en cours de frappe. */
export function cleanSlugInput(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX);
}

/** Message d'erreur en français simple, ou null si l'adresse est valide. */
export function slugError(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Au moins ${SLUG_MIN} caractères.`;
  if (slug.length > SLUG_MAX) return `${SLUG_MAX} caractères au maximum.`;
  if (!SLUG_RE.test(slug) || slug.includes("--")) {
    return "Lettres, chiffres et tirets seulement, sans tiret au début ni à la fin.";
  }
  if (RESERVED_SLUGS.has(slug)) return "Cette adresse est réservée. Essayez-en une autre.";
  return null;
}

/** Variantes d'une adresse prise ou refusée, la meilleure d'abord : « studio-awa-bj », « studio-awa-shop »… */
export function slugIdeas(slug: string, country: string): string[] {
  const base = slug.slice(0, SLUG_MAX - "-officiel".length).replace(/-+$/, "");
  return [country.toLowerCase(), "shop", "officiel", "2", "3", "4", "5"].map((end) => `${base}-${end}`).filter((idea) => !slugError(idea));
}

/** Adresse tirée du nom de la boutique ; trop courte ou réservée, elle est complétée par le pays. */
export function slugFromName(name: string, country: string): string {
  const slug = slugify(name);
  return slug && slugError(slug) ? (slugIdeas(slug, country)[0] ?? slug) : slug;
}

/** Deux initiales pour l'avatar de boutique : « Studio Awa » → « SA ». */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "B";
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toUpperCase();
}

/** Adresse publique de la boutique, sans protocole : studio-awa.boutiko.site. */
export function storeHost(slug: string): string {
  return `${slug}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site"}`;
}
