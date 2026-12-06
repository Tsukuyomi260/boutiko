import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Compte administrateur de la plateforme (profiles.role = 'admin', vérifié par la base). */
export const isAdmin = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
});

/** Page réservée : un non-admin voit une page introuvable (on ne révèle pas l'existence de l'admin). */
export async function requireAdmin() {
  if (!(await isAdmin())) notFound();
}
