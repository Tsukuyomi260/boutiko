"use client";

import { Suspense, use } from "react";

/** Nombre chargé en différé (ex. nouvelles commandes) ; rien tant que c'est 0. */
function Count({ promise, className }: { promise: Promise<number>; className: string }) {
  const n = use(promise);
  return n > 0 ? <span className={className}>{n > 99 ? "99+" : n}</span> : null;
}

export function CountBadge({ promise, className }: { promise?: Promise<number>; className: string }) {
  if (!promise) return null;
  return (
    <Suspense fallback={null}>
      <Count promise={promise} className={className} />
    </Suspense>
  );
}
