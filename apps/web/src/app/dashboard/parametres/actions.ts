"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isBuyButtonStyle } from "@/lib/buy-button";
import { supabaseEnv } from "@/lib/supabase/env";
import { backgroundOk, buttonColorOk } from "@/lib/theme";
import { storeUrl } from "@/lib/links";
import { sendCapiEvents } from "@/lib/meta/capi";
import { getMyStore } from "@/lib/store";
import { storeTag } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string; field?: "pixelId" | "token" | "testCode" };
export type SettingsResult<T = null> = { ok: true; data: T } | Fail;

const fail = (error: string, field?: Fail["field"]): Fail => ({ ok: false, error, field });
const GENERIC = "Une erreur est survenue. Vérifiez votre connexion puis réessayez.";

async function context() {
  const user = await getCurrentUser();
  if (!user) return null;
  const store = await getMyStore();
  if (!store) return null;
  return { store, supabase: await createClient() };
}

/**
 * Pixel Meta et API de conversion.
 * token : undefined = garder le jeton enregistré ; "" = le supprimer ; sinon le remplacer.
 */
export async function saveMetaSettings(input: {
  pixelId: string;
  token?: string;
  testEventCode: string;
}): Promise<SettingsResult<{ hasToken: boolean }>> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");

  const pixelId = String(input.pixelId ?? "").replace(/\s/g, "");
  if (pixelId && !/^[0-9]{5,20}$/.test(pixelId)) return fail("L'identifiant du pixel ne contient que des chiffres (15 ou 16 en général).", "pixelId");

  const testEventCode = String(input.testEventCode ?? "").trim();
  if (testEventCode && !/^[A-Za-z0-9]{3,30}$/.test(testEventCode)) return fail("Code de test invalide (ex. TEST12345).", "testCode");

  const token = input.token === undefined ? undefined : String(input.token).trim();
  if (token && (token.length < 20 || token.length > 500 || /\s/.test(token)))
    return fail("Ce jeton ne semble pas valide. Copiez-le en entier depuis le Gestionnaire d'événements.", "token");
  if (token && !pixelId) return fail("Ajoutez d'abord l'identifiant du pixel.", "pixelId");

  const { error: storeError } = await ctx.supabase.from("stores").update({ meta_pixel_id: pixelId || null }).eq("id", ctx.store.id);
  if (storeError) return fail(GENERIC);

  const secrets: Record<string, unknown> = {
    store_id: ctx.store.id,
    meta_test_event_code: testEventCode || null,
    updated_at: new Date().toISOString(),
  };
  if (token !== undefined) secrets.meta_capi_token = token || null;
  // Sans pixel, le jeton ne sert à rien : on l'efface.
  if (!pixelId) secrets.meta_capi_token = null;

  const { data, error } = await ctx.supabase
    .from("store_secrets")
    .upsert(secrets, { onConflict: "store_id" })
    .select("meta_capi_token")
    .single();
  if (error) return fail(GENERIC);

  updateTag(storeTag(ctx.store.slug));
  return { ok: true, data: { hasToken: Boolean(data?.meta_capi_token) } };
}

/** Envoie un événement de test à Meta (visible dans « Tester les événements »). */
export async function sendMetaTestEvent(): Promise<SettingsResult<{ received: number }>> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");

  const [{ data: store }, { data: secrets }] = await Promise.all([
    ctx.supabase.from("stores").select("meta_pixel_id").eq("id", ctx.store.id).single(),
    ctx.supabase.from("store_secrets").select("meta_capi_token, meta_test_event_code").eq("store_id", ctx.store.id).maybeSingle(),
  ]);
  if (!store?.meta_pixel_id) return fail("Enregistrez d'abord l'identifiant du pixel.", "pixelId");
  if (!secrets?.meta_capi_token) return fail("Enregistrez d'abord le jeton de l'API de conversion.", "token");
  if (!secrets.meta_test_event_code)
    return fail("Ajoutez le code de test affiché dans Meta (onglet « Tester les événements »), puis enregistrez.", "testCode");

  const h = await headers();
  const result = await sendCapiEvents({
    pixelId: store.meta_pixel_id,
    token: secrets.meta_capi_token,
    testEventCode: secrets.meta_test_event_code,
    events: [
      {
        name: "PageView",
        id: `test_${crypto.randomUUID()}`,
        sourceUrl: storeUrl(ctx.store.slug),
        user: {
          externalId: ctx.store.id,
          country: ctx.store.country,
          ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
          userAgent: h.get("user-agent"),
        },
      },
    ],
  });
  if (!result.ok) return fail(result.error);
  return { ok: true, data: { received: result.received } };
}

/** Animation du bouton d'achat de la boutique. */
export async function saveBuyButtonStyle(style: string): Promise<SettingsResult> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");
  if (!isBuyButtonStyle(style)) return fail("Animation inconnue.");
  const { error } = await ctx.supabase.from("stores").update({ buy_button_style: style }).eq("id", ctx.store.id);
  if (error) return fail(GENERIC);
  updateTag(storeTag(ctx.store.slug));
  return { ok: true, data: null };
}

/** Apparence de la boutique : logo, couleur du bouton, couleur de fond. */
export async function saveAppearanceSettings(input: {
  logoUrl: string | null;
  accentColor: string;
  bgColor: string;
}): Promise<SettingsResult> {
  const ctx = await context();
  if (!ctx) return fail("Votre session a expiré. Reconnectez-vous.");
  const accent = String(input.accentColor ?? "").toUpperCase();
  const bg = String(input.bgColor ?? "").toUpperCase();
  if (!buttonColorOk(accent)) return fail("Cette couleur est trop claire pour un bouton : le texte blanc serait illisible.");
  if (!backgroundOk(bg)) return fail("Ce fond est trop foncé : le texte de la boutique serait difficile à lire.");
  // Le logo doit venir du dossier de CETTE boutique dans notre stockage public.
  const logoPrefix = `${supabaseEnv().url}/storage/v1/object/public/public-assets/${ctx.store.id}/`;
  const logo = input.logoUrl ? String(input.logoUrl) : null;
  if (logo && !logo.startsWith(logoPrefix)) return fail("Logo invalide. Envoyez-le de nouveau.");

  const { error } = await ctx.supabase
    .from("stores")
    .update({ logo_url: logo, accent_color: accent, bg_color: bg })
    .eq("id", ctx.store.id);
  if (error) return fail(GENERIC);
  updateTag(storeTag(ctx.store.slug));
  return { ok: true, data: null };
}
