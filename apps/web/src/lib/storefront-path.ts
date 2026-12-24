import "server-only";
import { headers } from "next/headers";

/**
 * Préfixe des liens internes d'une boutique.
 * Sur « studio-awa.boutiko.site » : « » (la boutique est à la racine).
 * Ailleurs (aperçu sur le domaine principal, local) : « /boutique/studio-awa ».
 */
export async function storeBasePath(slug: string): Promise<string> {
  const host = ((await headers()).get("host") ?? "").split(":")[0].toLowerCase();
  return host.startsWith(`${slug}.`) ? "" : `/boutique/${slug}`;
}
