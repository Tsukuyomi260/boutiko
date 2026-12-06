"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Fbq = (...args: unknown[]) => void;
declare global {
  interface Window {
    fbq?: Fbq;
    /** Événements envoyés avant le chargement du pixel. */
    __boutikoPixel?: (() => void)[];
  }
}

/**
 * Pixel Meta de la boutique : PageView à chaque page.
 * L'identifiant vient de la base (chiffres uniquement, vérifié par contrainte SQL).
 */
export function MetaPixel({ pixelId }: { pixelId: string }) {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    // Le premier PageView part avec le script ; ensuite, un par navigation.
    if (first.current) {
      first.current = false;
      return;
    }
    trackPixel("PageView");
  }, [pathname]);

  if (!/^[0-9]{5,20}$/.test(pixelId)) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init',${JSON.stringify(pixelId)});fbq('track','PageView');
(window.__boutikoPixel||[]).forEach(function(f){f()});window.__boutikoPixel=[];`}
    </Script>
  );
}

/** Envoie un événement au pixel, ou le garde en attente s'il n'est pas encore chargé. */
export function trackPixel(event: string, data?: Record<string, unknown>, eventId?: string) {
  if (typeof window === "undefined") return;
  const run = () => window.fbq?.("track", event, data ?? {}, eventId ? { eventID: eventId } : undefined);
  if (window.fbq) run();
  else (window.__boutikoPixel ??= []).push(run);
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
