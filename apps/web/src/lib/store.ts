import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type MyStore = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  accentColor: string;
  bgColor: string;
  showOtherProducts: boolean;
  currency: string;
  country: string | null;
  linkSharedAt: string | null;
};

export type MyProfile = { fullName: string | null; firstName: string | null };

/**
 * Boutique du vendeur connecté (la première créée), ou null s'il n'en a pas encore.
 * Lecture soumise à la RLS : seules ses boutiques sont visibles hors boutiques actives.
 */
export const getMyStore = cache(async (): Promise<MyStore | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .select("id, name, slug, description, logo_url, accent_color, bg_color, show_other_products, currency, country, link_shared_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Lecture de la boutique impossible : ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description,
    logoUrl: data.logo_url,
    accentColor: data.accent_color,
    bgColor: data.bg_color ?? "#FFFFFF",
    showOtherProducts: data.show_other_products === true,
    currency: data.currency,
    country: data.country,
    linkSharedAt: data.link_shared_at,
  };
});

export const getMyProfile = cache(async (): Promise<MyProfile> => {
  const user = await getCurrentUser();
  if (!user) return { fullName: null, firstName: null };
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const fullName = data?.full_name?.trim() || null;
  return { fullName, firstName: fullName ? fullName.split(/\s+/)[0] : null };
});
