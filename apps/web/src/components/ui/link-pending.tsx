"use client";

import { useLinkStatus } from "next/link";

/**
 * À poser dans un `<Link>` : marque le lien touché tant que la page suivante n'est pas prête.
 * Le style se règle sur le lien avec `has-data-pending:`.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending hidden /> : null;
}
