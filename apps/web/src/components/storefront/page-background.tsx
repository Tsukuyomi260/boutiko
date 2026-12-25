"use client";

import { useLayoutEffect, useRef } from "react";
import { backgroundOk } from "@/lib/theme";

/**
 * Fond propre à une page de la boutique (produit, paiement) : remplace le fond de la boutique
 * sur toute la page, en-tête et pied de page compris. Couleur validée (hex clair) avant usage.
 */
export function PageBackground({ color }: { color: string | null }) {
  const style = useRef<HTMLStyleElement>(null);

  // Next garde en mémoire la page quittée : sans ça, son fond resterait sur la page suivante.
  useLayoutEffect(() => {
    const el = style.current;
    if (!el) return;
    el.disabled = false;
    return () => {
      el.disabled = true;
    };
  }, [color]);

  if (!color || !backgroundOk(color)) return null;
  // `!important` : la couleur de la boutique est posée directement sur le cadre (attribut style).
  return <style ref={style}>{`[data-sf-shell]{--sf-bg:${color}!important}`}</style>;
}
