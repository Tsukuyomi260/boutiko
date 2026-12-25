import { supabaseEnv } from "@/lib/supabase/env";

/** L'image vient-elle du dossier de CETTE boutique, dans notre stockage public ? */
export function isStoreImage(url: string, storeId: string): boolean {
  return url.startsWith(`${supabaseEnv().url}/storage/v1/object/public/public-assets/${storeId}/`);
}
