"use client";

import { useEffect } from "react";

const KEY = "boutiko:notifications:vu";

/** Pastille sur les éléments arrivés depuis la dernière visite, puis mémorise la visite. */
export function SeenMarker({ latest }: { latest: string }) {
  useEffect(() => {
    let last: string | null = null;
    try {
      last = localStorage.getItem(KEY);
    } catch {
      return;
    }
    if (last) {
      document.querySelectorAll<HTMLElement>("[data-at]").forEach((el) => {
        if ((el.dataset.at ?? "") > last!) el.querySelector<HTMLElement>("[data-new-dot]")?.removeAttribute("hidden");
      });
    }
    try {
      localStorage.setItem(KEY, latest);
    } catch {
      // Stockage indisponible.
    }
  }, [latest]);
  return null;
}
