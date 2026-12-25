/**
 * Paramètre `[store]` des pages d'une boutique.
 *
 * « ~studio-awa » : visite sur studio-awa.boutiko.site (posé par proxy.ts), la boutique est à la racine.
 * « studio-awa »  : aperçu sur le domaine principal ou en local, sous /boutique/studio-awa.
 *
 * L'adresse suffit ainsi à écrire les liens, sans lire la requête : les pages restent statiques,
 * servies par le CDN au plus près de l'acheteur.
 */
export const OWN_HOST = "~";

export function storeFromParam(param: string): { slug: string; /** Préfixe des liens internes. */ base: string } {
  const own = param.startsWith(OWN_HOST);
  const slug = own ? param.slice(OWN_HOST.length) : param;
  return { slug, base: own ? "" : `/boutique/${slug}` };
}
