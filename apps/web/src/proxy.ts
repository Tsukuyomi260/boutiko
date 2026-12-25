import { NextResponse, type NextRequest } from "next/server";
import { COUNTRY_COOKIE } from "@/lib/buyer-country";
import { RESERVED_SLUGS } from "@/lib/slug";
import { OWN_HOST } from "@/lib/storefront-path";
import { updateSession } from "@/lib/supabase/proxy";

const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site").toLowerCase();

/**
 * Boutique demandée par l'adresse : « studio-awa.boutiko.site » → « studio-awa ».
 * En local, « studio-awa.localhost:3000 » marche aussi.
 */
function storeSlugFromHost(host: string | null): string | null {
  if (!host) return null;
  const hostname = host.split(":")[0].toLowerCase();
  for (const root of [ROOT_DOMAIN, "localhost"]) {
    if (!hostname.endsWith(`.${root}`)) continue;
    const sub = hostname.slice(0, -(root.length + 1));
    if (!sub || sub.includes(".") || RESERVED_SLUGS.has(sub)) return null;
    return sub;
  }
  return null;
}

/**
 * Pays de l'acheteur d'après sa connexion (en-tête posé par Vercel), gardé dans un cookie :
 * la page de paiement est la même pour tous, elle choisit le bon pays une fois affichée.
 */
function rememberCountry(request: NextRequest, response: NextResponse) {
  const country = request.headers.get("x-vercel-ip-country");
  if (country && request.cookies.get(COUNTRY_COOKIE)?.value !== country)
    response.cookies.set(COUNTRY_COOKIE, country, { path: "/", maxAge: 30 * 86400, sameSite: "lax" });
  return response;
}

export async function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  // Une seule adresse pour le site : la session ne suit pas d'un sous-domaine à l'autre,
  // un vendeur connecté sur « www » devrait se reconnecter sur « app ».
  if (host === `app.${ROOT_DOMAIN}` && request.method === "GET")
    return NextResponse.redirect(`https://www.${ROOT_DOMAIN}${request.nextUrl.pathname}${request.nextUrl.search}`);

  const { pathname } = request.nextUrl;
  const slug = storeSlugFromHost(host);
  if (slug) {
    // Boutique publique : pas de session vendeur à rafraîchir, on réécrit vers /boutique/~<slug>/…
    const url = request.nextUrl.clone();
    url.pathname = `/boutique/${OWN_HOST}${slug}${pathname === "/" ? "" : pathname}`;
    return rememberCountry(request, NextResponse.rewrite(url));
  }
  if (pathname.startsWith("/boutique/")) {
    // « ~ » est réservé aux sous-domaines : ici, les liens de la page ne mèneraient nulle part.
    if (pathname.startsWith(`/boutique/${OWN_HOST}`)) {
      const url = request.nextUrl.clone();
      url.pathname = pathname.replace(OWN_HOST, "");
      return NextResponse.redirect(url);
    }
    return rememberCountry(request, NextResponse.next());
  }
  return updateSession(request);
}

export const config = {
  // Tout sauf les fichiers statiques et les images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
