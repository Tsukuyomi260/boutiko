import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/**
 * Client Supabase côté serveur (Server Components, Server Actions, Route Handlers).
 * Créer un nouveau client à chaque requête : ne jamais le partager.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(supabaseEnv().url, supabaseEnv().key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component : écriture impossible, sans gravité.
          // Le proxy rafraîchit la session à chaque requête.
        }
      },
    },
  });
}
