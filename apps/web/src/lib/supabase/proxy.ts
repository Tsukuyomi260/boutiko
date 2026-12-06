import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { supabaseEnv } from "./env";

/** Pages réservées aux vendeurs connectés. */
const PROTECTED_PREFIXES = ["/dashboard", "/creer-boutique", "/admin"];
/** Pages de connexion : inutiles quand on est déjà connecté. */
const AUTH_PAGES = ["/connexion"];

const startsWithAny = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Rafraîchit la session Supabase (cookies) et applique les redirections simples.
 * Vérification « optimiste » : chaque lecture de données sensibles revérifie
 * l'utilisateur côté serveur (API NestJS ou Server Component).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseEnv().url, supabaseEnv().key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getClaims() vérifie la signature du jeton (clé publique du projet) : ne pas
  // remplacer par getSession(), qui fait confiance aux cookies sans vérifier.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!isSignedIn && startsWithAny(pathname, PROTECTED_PREFIXES)) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    url.searchParams.set("suite", `${pathname}${search}`);
    return redirectWithCookies(url, response);
  }

  if (isSignedIn && startsWithAny(pathname, AUTH_PAGES)) {
    const url = request.nextUrl.clone();
    url.pathname = safeNext(request.nextUrl.searchParams.get("suite"));
    url.search = "";
    return redirectWithCookies(url, response);
  }

  return response;
}

/** Garde les cookies de session rafraîchis lors d'une redirection. */
function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}
