"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Fbq = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
};
declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const SCRIPT = "https://connect.facebook.net/en_US/fbevents.js";
/** Chargement au plus tard, même si une image traîne encore. */
const PATIENCE_MS = 8_000;

/** Meta ignore un événement reçu avant « init » : ceux de la page attendent que le pixel de la boutique démarre. */
let started = false;
const waiting: unknown[][] = [];

/** File d'attente officielle de Meta : les événements envoyés avant le script partent avec lui. */
function pixel(): Fbq {
  if (window.fbq) return window.fbq;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] });
  window._fbq ??= fbq;
  return (window.fbq = fbq);
}

/**
 * Identifiant de la publicité touchée (« ?fbclid=… »), gardé dans le cookie `_fbc` de Meta.
 * Le script de Meta le fait aussi, mais il arrive tard : l'acheteur a pu changer de page.
 */
function keepAdClick() {
  const click = new URLSearchParams(window.location.search).get("fbclid");
  if (!click || document.cookie.includes(click)) return;
  const root = window.location.hostname.split(".").slice(-2).join(".");
  document.cookie = `_fbc=fb.1.${Date.now()}.${encodeURIComponent(click)}; path=/; max-age=7776000; SameSite=Lax${root.includes(".") ? `; domain=.${root}` : ""}`;
}

/**
 * Pixel Meta de la boutique : PageView à chaque page. Son script pèse 280 Ko : il se charge une
 * fois la page affichée, sans lui prendre le réseau ni le processeur du téléphone.
 * L'identifiant vient de la base (chiffres uniquement, vérifié par contrainte SQL).
 */
export function MetaPixel({ pixelId }: { pixelId: string }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!/^[0-9]{5,20}$/.test(pixelId)) return;
    if (!started) {
      keepAdClick();
      pixel()("init", pixelId);
      loadWhenIdle();
    }
    pixel()("track", "PageView");
    started = true;
    for (const event of waiting.splice(0)) pixel()(...event);
  }, [pixelId, pathname]);

  return null;
}

function loadWhenIdle() {
  let asked = false;
  const load = () => {
    if (asked) return;
    asked = true;
    const script = document.createElement("script");
    script.async = true;
    script.src = SCRIPT;
    document.head.append(script);
  };
  const whenIdle = () => (window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 2_000 }) : setTimeout(load, 300));
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
  setTimeout(load, PATIENCE_MS);
}

/** Envoie un événement au pixel de la boutique (sans effet si elle n'en a pas). */
export function trackPixel(event: string, data?: Record<string, unknown>, eventId?: string) {
  const args = ["track", event, data ?? {}, eventId ? { eventID: eventId } : undefined];
  if (started) pixel()(...args);
  else waiting.push(args);
}

/** Événement envoyé une fois à l'affichage (ViewContent sur la page produit…). */
export function PixelEvent({ event, data, eventId }: { event: string; data?: Record<string, unknown>; eventId?: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    trackPixel(event, data, eventId);
  }, [event, data, eventId]);
  return null;
}
