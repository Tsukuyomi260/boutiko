import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Client Supabase anonyme, sans cookies : pour les pages publiques mises en cache
 * (boutique, page produit). Ne voit que ce que la RLS rend public.
 */
export function createPublicClient() {
  return createSupabaseClient(supabaseEnv().url, supabaseEnv().key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
