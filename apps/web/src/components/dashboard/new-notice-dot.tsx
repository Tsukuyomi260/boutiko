"use client";

import { useSyncExternalStore } from "react";
import { NOTICES_SEEN_KEY, onNoticesSeen } from "@/lib/notices-key";

/** Point vert si un événement est plus récent que la dernière visite des notifications. */
export function NewNoticeDot({ latest }: { latest: string }) {
  const isNew = useSyncExternalStore(
    onNoticesSeen,
    () => {
      try {
        const seen = localStorage.getItem(NOTICES_SEEN_KEY);
        return !seen || Date.parse(latest) > Date.parse(seen);
      } catch {
        return false;
      }
    },
    () => false,
  );
  if (!isNew) return null;
  return (
    <span className="absolute top-[11px] right-3 size-[9px] rounded-full border-2 border-white bg-accent motion-safe:animate-pop">
      <span className="sr-only">Du nouveau</span>
    </span>
  );
}
