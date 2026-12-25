"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Données en direct : la page se recharge en arrière-plan (sans clignoter) toutes les
 * `seconds` secondes, et dès que l'onglet redevient visible. En pause si l'onglet est caché.
 */
export function LiveRefresh({ seconds = 20, hidden, className }: { seconds?: number; /** Rafraîchit sans rien afficher. */ hidden?: boolean; className?: string }) {
  const router = useRouter();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => {
      router.refresh();
      setTick((t) => t + 1);
    };
    const start = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (document.visibilityState === "visible") refresh();
      }, seconds * 1000);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
        start();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds]);

  if (hidden) return null;
  return (
    <span
      className={cn("inline-flex h-[26px] items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12.5px] font-semibold tracking-normal whitespace-nowrap text-brand", className)}
      title={`Mis à jour toutes les ${seconds} s`}
    >
      <span className="relative flex size-2">
        <span key={tick} aria-hidden className="absolute inset-0 rounded-full bg-accent opacity-75 motion-safe:animate-ping" />
        <span aria-hidden className="relative size-2 rounded-full bg-accent" />
      </span>
      En direct
    </span>
  );
}
