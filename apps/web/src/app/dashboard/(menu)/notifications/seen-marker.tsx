"use client";

import { useEffect, useSyncExternalStore } from "react";
import { NOTICES_SEEN_KEY, noticesSeen, onNoticesSeen } from "@/lib/notices-key";

/** Dernière notification vue avant cette visite. Gardée tant que la page est ouverte. */
let before: string | null = null;
let leaving: ReturnType<typeof setTimeout> | undefined;

/** Retient ce qui vient d'être vu : la cloche s'éteint. */
export function SeenMarker({ latest }: { latest: string }) {
  useEffect(() => {
    try {
      before ??= localStorage.getItem(NOTICES_SEEN_KEY);
      localStorage.setItem(NOTICES_SEEN_KEY, latest);
    } catch {
      return; // Stockage indisponible : pas de point, et rien à retenir.
    }
    noticesSeen();
  }, [latest]);

  useEffect(() => {
    clearTimeout(leaving);
    return () => {
      leaving = setTimeout(() => (before = null));
    };
  }, []);

  return null;
}

/** Point vert sur ce qui est arrivé depuis la visite d'avant. */
export function NewDot({ at }: { at: string }) {
  const isNew = useSyncExternalStore(
    onNoticesSeen,
    () => before !== null && Date.parse(at) > Date.parse(before),
    () => false,
  );
  if (!isNew) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 size-[13px] rounded-full border-2 border-white bg-accent">
      <span className="sr-only">Nouveau</span>
    </span>
  );
}
