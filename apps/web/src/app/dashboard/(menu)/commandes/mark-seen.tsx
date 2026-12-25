"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { markOrdersSeen } from "./actions";

/**
 * Remet la pastille « Commandes » à zéro quand la page est vue,
 * et à chaque rafraîchissement en direct tant qu'elle reste ouverte.
 */
export function MarkOrdersSeen({ latestPaidAt }: { latestPaidAt: string | null }) {
  const router = useRouter();
  const last = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (last.current === latestPaidAt) return;
    last.current = latestPaidAt;
    void markOrdersSeen().then(() => router.refresh());
  }, [latestPaidAt, router]);
  return null;
}
