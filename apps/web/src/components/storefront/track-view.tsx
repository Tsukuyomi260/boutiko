"use client";

import { useEffect } from "react";

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|headless|lighthouse/i;

/**
 * Compte une visite (compteur agrégé par jour, sans cookie ni donnée personnelle).
 * Une seule fois par page et par session ; robots et aperçus de liens ignorés.
 */
export function TrackView({ store, kind, product }: { store: string; kind: "store" | "product" | "checkout"; product?: string }) {
  useEffect(() => {
    if (navigator.webdriver || BOT_RE.test(navigator.userAgent)) return;
    const key = `boutiko:vu:${store}:${kind}:${product ?? ""}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Navigation privée stricte : on compte quand même.
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !apiKey) return;
    void fetch(`${url}/rest/v1/rpc/track_view`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", apikey: apiKey, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ p_store_slug: store, p_kind: kind, p_product_slug: product ?? null }),
    }).catch(() => {});
  }, [store, kind, product]);
  return null;
}
