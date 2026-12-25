"use server";

import { revalidateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { api, ApiError } from "@/lib/api";
import { storeTag } from "@/lib/storefront";

export type Failure = { code: string; label: string; advice: string };

export type StartResult =
  | {
      ok: true;
      orderId: string;
      token: string;
      status: "pending" | "paid" | "failed";
      redirectUrl: string | null;
      failure: Failure | null;
    }
  | { ok: false; error: string };

export type PollResult =
  | { ok: true; status: "pending" | "paid" | "failed"; failure: Failure | null }
  | { ok: false; error: string };

/** Lance le paiement : commande + demande envoyée au téléphone de l'acheteur (ou page carte). */
export async function startCheckout(input: {
  storeSlug: string;
  productSlug: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  network: string;
  otp?: string;
  promoCode?: string;
  initiateEventId?: string;
}): Promise<StartResult> {
  const h = await headers();
  const c = await cookies();
  try {
    const res = await api<Omit<Extract<StartResult, { ok: true }>, "ok">>("/checkout", {
      method: "POST",
      body: {
        storeSlug: input.storeSlug,
        productSlug: input.productSlug,
        name: input.name,
        email: input.email,
        phone: input.phone,
        country: input.country,
        network: input.network,
        otp: input.otp,
        promoCode: input.promoCode,
        tracking: {
          initiateEventId: input.initiateEventId,
          fbp: c.get("_fbp")?.value,
          fbc: c.get("_fbc")?.value,
          ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? undefined,
          userAgent: h.get("user-agent") ?? undefined,
          sourceUrl: h.get("referer") ?? undefined,
        },
      },
    });
    return { ok: true, ...res };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Une erreur est survenue. Réessayez." };
  }
}

/** État du paiement (l'API revérifie chez SasPay si besoin). */
export async function pollOrder(orderId: string, token: string): Promise<PollResult> {
  try {
    const res = await api<{ status: "pending" | "paid" | "failed"; failure: Failure | null }>(
      `/checkout/orders/${encodeURIComponent(orderId)}?t=${encodeURIComponent(token)}`,
    );
    return { ok: true, status: res.status, failure: res.failure };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Connexion impossible." };
  }
}

/** Avis de l'acheteur sur un produit de sa commande : publié aussitôt sur la boutique. */
export async function publishReview(
  orderId: string,
  token: string,
  review: { productId: string; rating: number; comment: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { storeSlug } = await api<{ storeSlug: string }>(`/checkout/orders/${encodeURIComponent(orderId)}/reviews?t=${encodeURIComponent(token)}`, {
      method: "POST",
      body: review,
    });
    // Les pages de la boutique repartent à neuf, sans recharger la page d'achat ouverte.
    revalidateTag(storeTag(storeSlug), { expire: 1 });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Une erreur est survenue. Réessayez." };
  }
}

export type PromoPreview = { ok: true; code: string; discount: number; total: number; label: string } | { ok: false; error: string };

/** Vérifie un code promo et renvoie la remise, avant le paiement. */
export async function checkPromo(storeSlug: string, productSlug: string, code: string): Promise<PromoPreview> {
  try {
    const res = await api<{ code: string; discount: number; total: number; label: string }>("/checkout/promo", {
      method: "POST",
      body: { storeSlug, productSlug, code },
    });
    return { ok: true, ...res };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Vérification impossible. Réessayez." };
  }
}
