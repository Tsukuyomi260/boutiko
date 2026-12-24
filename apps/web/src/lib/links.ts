/**
 * Liens publics d'une boutique. Un seul endroit pour les construire :
 * si le format change (domaine perso, etc.), tout suit.
 *
 *   Boutique  : https://studio-awa.boutiko.site
 *   Produit   : https://studio-awa.boutiko.site/p/guide-couture     (page de vente)
 *   Paiement  : https://studio-awa.boutiko.site/payer/guide-couture (va droit au paiement)
 */

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site";

export function storeUrl(storeSlug: string): string {
  return `https://${storeSlug}.${ROOT_DOMAIN}`;
}

export function productUrl(storeSlug: string, productSlug: string): string {
  return `${storeUrl(storeSlug)}/p/${productSlug}`;
}

export function checkoutUrl(storeSlug: string, productSlug: string): string {
  return `${storeUrl(storeSlug)}/payer/${productSlug}`;
}

/** Affichage compact, sans « https:// ». */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}
