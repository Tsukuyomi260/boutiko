"use server";

import { revalidateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { findCountry, STORE_DESCRIPTION_MAX } from "@/lib/countries";
import { slugError } from "@/lib/slug";
import { getMyStore, hasProducts } from "@/lib/store";
import { storeTag } from "@/lib/storefront";
import { isStoreImage } from "@/lib/store-image";
import { createClient } from "@/lib/supabase/server";
import { buttonColorOk } from "@/lib/theme";

/*
 * Création de la boutique. Chaque action revérifie l'utilisateur ; la RLS Supabase
 * garantit en plus qu'on ne crée ou ne modifie que sa propre boutique.
 */

type Refusal = { ok: false; error: string; field?: string };
type Result<T = object> = ({ ok: true } & T) | Refusal;

const fail = (error: string, field?: string): Refusal => ({ ok: false, error, field });
const GENERIC = "Une erreur est survenue. Vérifiez votre connexion puis réessayez.";
const SIGNED_OUT = "Votre session a expiré. Reconnectez-vous.";

const line = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** Étape 1 : nom du vendeur. (Le pays part avec la boutique.) */
export async function saveProfile(input: { fullName: string }): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);
  const fullName = line(input.fullName);
  if (fullName.length < 2 || fullName.length > 80) return fail("Entrez votre nom, par exemple Awa Koné.", "fullName");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
  return error ? fail(GENERIC) : { ok: true };
}

/**
 * Étape 2 : crée la boutique, ou corrige celle qui vient d'être créée : retour en arrière,
 * ou réponse perdue par un réseau coupé au premier essai.
 */
export async function saveStore(input: { name: string; slug: string; country: string; description: string }): Promise<Result<{ storeId: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail(SIGNED_OUT);

  const name = line(input.name);
  if (name.length < 2 || name.length > 80) return fail("Entre 2 et 80 caractères.", "name");
  const slug = line(input.slug);
  const problem = slugError(slug);
  if (problem) return fail(problem, "slug");
  const country = findCountry(line(input.country));
  if (!country) return fail("Choisissez votre pays à la première étape.");
  const description = String(input.description ?? "").trim();
  if (description.length > STORE_DESCRIPTION_MAX) return fail(`${STORE_DESCRIPTION_MAX} caractères au maximum.`, "description");

  const mine = await getMyStore();
  // Boutique déjà lancée (autre onglet) : son adresse et sa devise ne changent plus d'ici.
  if (mine && (await hasProducts(mine.id))) return fail("Votre boutique est déjà créée. Rechargez la page pour l'ouvrir.");

  const supabase = await createClient();
  const values = { name, slug, country: country.code, currency: country.currency, description: description || null };
  const { data, error } = await (mine
    ? supabase.from("stores").update(values).eq("id", mine.id).select("id").single()
    : supabase.from("stores").insert({ ...values, owner_id: user.id }).select("id").single());
  if (error) return error.code === "23505" ? fail("Cette adresse vient d'être prise.", "slug") : fail(GENERIC);

  refreshStorefront(slug);
  if (mine && mine.slug !== slug) refreshStorefront(mine.slug);
  return { ok: true, storeId: data.id as string };
}

/** Étape 3 : logo et couleur. */
export async function saveStyle(input: { logoUrl: string | null; accentColor: string }): Promise<Result> {
  const store = await getMyStore();
  if (!store) return fail(SIGNED_OUT);
  const accentColor = line(input.accentColor).toUpperCase();
  if (!buttonColorOk(accentColor)) return fail("Cette couleur est trop claire\u00a0: le texte blanc des boutons serait illisible.");
  const logoUrl = input.logoUrl ? String(input.logoUrl) : null;
  if (logoUrl && !isStoreImage(logoUrl, store.id)) return fail("Logo invalide. Envoyez-le de nouveau.");

  const supabase = await createClient();
  const { error } = await supabase.from("stores").update({ logo_url: logoUrl, accent_color: accentColor }).eq("id", store.id);
  if (error) return fail(GENERIC);
  refreshStorefront(store.slug);
  return { ok: true };
}

/**
 * La page publique repart à neuf une seconde plus tard, même si quelqu'un avait ouvert cette adresse
 * avant la création. (Avec 0 seconde ou updateTag, Next rechargerait aussi le formulaire en cours.)
 */
function refreshStorefront(slug: string) {
  revalidateTag(storeTag(slug), { expire: 1 });
}
