"use server";

import { revalidateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { findCountry, STORE_COLORS, STORE_DESCRIPTION_MAX } from "@/lib/countries";
import { slugError } from "@/lib/slug";
import { storeTag } from "@/lib/storefront";
import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Création de boutique. Chaque action revérifie l'utilisateur ; la RLS Supabase
 * garantit en plus qu'on ne crée / modifie que ses propres boutiques.
 */

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

const fail = (error: string, field?: string): { ok: false; error: string; field?: string } => ({
  ok: false,
  error,
  field,
});
const GENERIC = "Une erreur est survenue. Vérifiez votre connexion puis réessayez.";
const SIGNED_OUT = "Votre session a expiré. Reconnectez-vous.";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Étape 1 : nom du vendeur. */
export async function saveProfile(input: { fullName: string }): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const fullName = str(input.fullName).replace(/\s+/g, " ");
  if (fullName.length < 2) return fail("Entrez votre nom, par exemple Awa Koné.", "fullName");
  if (fullName.length > 80) return fail("80 caractères au maximum.", "fullName");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
  if (error) return fail(GENERIC);
  return { ok: true, data: null };
}

export type SlugStatus = "available" | "taken" | "invalid";

/** Vérifie en direct si une adresse est libre (la base reste juge en dernier). */
export async function checkSlug(rawSlug: string): Promise<ActionResult<{ status: SlugStatus; message?: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const slug = str(rawSlug);
  const invalid = slugError(slug);
  if (invalid) return { ok: true, data: { status: "invalid", message: invalid } };

  const supabase = await createClient();
  const { data, error } = await supabase.from("stores").select("owner_id").eq("slug", slug).maybeSingle();
  if (error) return fail(GENERIC);
  if (data && data.owner_id !== user.id) {
    return { ok: true, data: { status: "taken", message: "Cette adresse est déjà prise." } };
  }
  return { ok: true, data: { status: "available" } };
}

/** Étape 2 : crée la boutique (ou met à jour la sienne si on revient en arrière). */
export async function saveStore(input: {
  storeId?: string | null;
  name: string;
  slug: string;
  country: string;
}): Promise<ActionResult<{ storeId: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const name = str(input.name).replace(/\s+/g, " ");
  if (name.length < 2) return fail("Le nom doit faire au moins 2 caractères.", "name");
  if (name.length > 80) return fail("80 caractères au maximum.", "name");

  const slug = str(input.slug);
  const invalid = slugError(slug);
  if (invalid) return fail(invalid, "slug");

  const country = findCountry(str(input.country));
  if (!country) return fail("Choisissez votre pays.", "country");

  const supabase = await createClient();
  const values = { name, slug, country: country.code, currency: country.currency };

  const query = input.storeId
    ? supabase.from("stores").update(values).eq("id", input.storeId).select("id").maybeSingle()
    : supabase
        .from("stores")
        .insert({ ...values, owner_id: user.id })
        .select("id")
        .single();

  const { data, error } = await query;
  if (error) {
    if (error.code === "23505") return fail("Cette adresse vient d'être prise. Choisissez-en une autre.", "slug");
    if (error.code === "23514") return fail("Cette adresse n'est pas valide.", "slug");
    return fail(GENERIC);
  }
  if (!data) return fail("Boutique introuvable. Rechargez la page.");
  refreshStorefront(slug);
  return { ok: true, data: { storeId: data.id as string } };
}

/** Étape 3 : logo et couleur. */
export async function saveAppearance(input: {
  storeId: string;
  logoUrl: string | null;
  accentColor: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const accentColor = str(input.accentColor).toUpperCase();
  if (!STORE_COLORS.some((c) => c.value === accentColor)) return fail("Choisissez une des couleurs proposées.");

  // Le logo doit venir du dossier de CETTE boutique dans notre stockage public.
  const logoPrefix = `${supabaseEnv().url}/storage/v1/object/public/public-assets/${input.storeId}/`;
  const logoUrl = input.logoUrl ? str(input.logoUrl) : null;
  if (logoUrl && !logoUrl.startsWith(logoPrefix)) return fail("Logo invalide. Envoyez-le de nouveau.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .update({ logo_url: logoUrl, accent_color: accentColor })
    .eq("id", input.storeId)
    .select("id, slug")
    .maybeSingle();
  if (error) return fail(GENERIC);
  if (!data) return fail("Boutique introuvable. Rechargez la page.");
  refreshStorefront(data.slug as string);
  return { ok: true, data: null };
}



/** Étape 4 : présentation courte. */
export async function saveDescription(input: { storeId: string; description: string }): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const description = str(input.description);
  if (description.length > STORE_DESCRIPTION_MAX) return fail(`${STORE_DESCRIPTION_MAX} caractères au maximum.`, "description");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .update({ description: description || null })
    .eq("id", input.storeId)
    .select("id, slug")
    .maybeSingle();
  if (error) return fail(GENERIC);
  if (!data) return fail("Boutique introuvable. Rechargez la page.");
  refreshStorefront(data.slug as string);
  return { ok: true, data: null };
}

/**
 * Boutique publique : nouvelle version dès la visite suivante. (Pas updateTag ici :
 * il recharge la page de création, qui renvoie au tableau de bord une fois la boutique créée.)
 */
function refreshStorefront(slug: string) {
  revalidateTag(storeTag(slug), "max");
}
