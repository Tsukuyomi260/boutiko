import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

/** Client Supabase pour les composants client (navigateur). Session en cookies. */
export function createClient() {
  return createBrowserClient(supabaseEnv().url, supabaseEnv().key);
}
