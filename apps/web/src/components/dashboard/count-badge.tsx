"use client";

import { Suspense, use } from "react";
import type { NavBadges } from "./nav";

/** Ce que compte chaque pastille, pour les lecteurs d'écran. */
const WORDS: Record<keyof NavBadges, string> = { newOrders: "nouvelles", payouts: "à traiter" };

function Count({ promise, word, className }: { promise: Promise<number>; word: string; className: string }) {
  const n = use(promise);
  return n > 0 ? (
    <span className={className}>
      {n > 99 ? "99+" : n}
      <span className="sr-only"> {word}</span>
    </span>
  ) : null;
}

/** Nombre chargé en différé (nouvelles commandes, retraits à traiter) ; rien tant que c'est 0. */
export function CountBadge({ name, badges, className }: { name?: keyof NavBadges; badges: NavBadges; className: string }) {
  const promise = name && badges[name];
  if (!promise) return null;
  return (
    <Suspense fallback={null}>
      <Count promise={promise} word={WORDS[name]} className={className} />
    </Suspense>
  );
}
