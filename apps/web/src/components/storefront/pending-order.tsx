"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Clock } from "lucide-react";
import { pollOrder } from "@/app/boutique/actions";
import { LoadingDots } from "@/components/ui/button";

/** Retour sur la page de remerciement avant la confirmation : on attend puis on recharge. */
export function PendingOrder({ orderId, token }: { orderId: string; token: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    async function tick() {
      const res = await pollOrder(orderId, token);
      if (stopped) return;
      if (res.ok && res.status !== "pending") router.refresh();
      else setTimeout(() => void tick(), 3000);
    }
    const t = setTimeout(() => void tick(), 2000);
    return () => {
      stopped = true;
      clearTimeout(t);
    };
  }, [orderId, token, router]);

  return (
    <div className="flex flex-col items-center gap-4 rounded-panel border border-line-strong px-5 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-tint text-brand">
        <Clock aria-hidden className="size-8" strokeWidth={1.8} />
      </span>
      <h1 className="text-xl font-bold">Confirmation en cours</h1>
      <p className="text-[15px] text-ink-soft">Nous attendons la confirmation de votre paiement. Cette page se met à jour toute seule.</p>
      <span className="flex items-center gap-2 text-sm text-ink-muted">
        <LoadingDots /> Un instant…
      </span>
    </div>
  );
}
