"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

/**
 * Description du vendeur : ses boutons « Acheter » et ses liens vers la boutique (« ../payer/guide »,
 * voir lib/rich-text.ts) ouvrent la page suivante sans recharger, comme les autres boutons.
 */
export function SoftLinks({ children }: { children: ReactNode }) {
  const router = useRouter();

  function open(e: MouseEvent) {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="../"]');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // Animation de départ du bouton (voir BuyButton).
    link.dataset.go = "1";
    setTimeout(() => delete link.dataset.go, 700);
    router.push(link.pathname + link.search + link.hash);
  }

  return <div onClick={open}>{children}</div>;
}
