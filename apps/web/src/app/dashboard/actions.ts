"use server";

import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

/** Le vendeur a partagé un lien (copie ou partage) : l'étape « Partager » de l'accueil est faite. */
export async function markLinkShared(): Promise<void> {
  const store = await getMyStore();
  if (!store || store.linkSharedAt) return;
  const supabase = await createClient();
  await supabase.from("stores").update({ link_shared_at: new Date().toISOString() }).eq("id", store.id).is("link_shared_at", null);
}
