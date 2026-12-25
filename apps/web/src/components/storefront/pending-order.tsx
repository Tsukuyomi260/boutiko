"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Clock, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { StatusIcon, StatusPanel, StatusText, StatusWaiting } from "./payment-status";
import { usePaymentWatch } from "./use-payment-watch";

/** Paiement pas encore confirmé (ou service injoignable) : on attend, puis la page affiche l'achat. */
export function PendingOrder({ orderId, token, storeHref }: { orderId: string; token: string; storeHref: string }) {
  const router = useRouter();
  const order = useMemo(() => ({ id: orderId, token }), [orderId, token]);
  const [done, setDone] = useState(false);
  const { phase, askAgain } = usePaymentWatch(order, () => {
    setDone(true);
    router.refresh();
  });

  return (
    <StatusPanel
      visual={<StatusIcon icon={Clock} />}
      title="Confirmation en cours"
      titleAs="h1"
      actions={
        phase === "waiting" || done ? null : (
          <>
            {phase === "stopped" ? (
              <Button size="lg" onClick={askAgain}>
                <RotateCcw aria-hidden strokeWidth={2.2} />
                Vérifier à nouveau
              </Button>
            ) : null}
            <Link href={storeHref} className={buttonClasses({ variant: "secondary", size: "lg" })}>
              Retour à la boutique
            </Link>
          </>
        )
      }
    >
      <StatusText>Nous attendons la réponse de votre opérateur. Votre achat s&apos;ouvrira ici tout seul.</StatusText>
      {phase === "stopped" ? null : <StatusWaiting>Un instant</StatusWaiting>}
      {phase === "waiting" || done ? null : (
        <p className="mt-1 text-[14.5px] text-pretty text-ink-muted motion-safe:animate-fade-in">Vous n&apos;avez pas terminé le paiement&nbsp;? Retournez à la boutique pour recommencer.</p>
      )}
    </StatusPanel>
  );
}
