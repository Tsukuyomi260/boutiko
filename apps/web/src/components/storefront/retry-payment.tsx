"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

const key = (orderId: string) => `boutiko:reprendre:${orderId}`;
const never = () => () => {};

/** Avant de partir sur la page de paiement externe : l'adresse où recommencer en cas d'échec. */
export function rememberCheckout(orderId: string, href: string) {
  try {
    sessionStorage.setItem(key(orderId), href);
  } catch {
    // Navigation privée stricte : l'acheteur repassera par la boutique.
  }
}

function recall(orderId: string) {
  try {
    return sessionStorage.getItem(key(orderId));
  } catch {
    return null;
  }
}

/** Paiement externe refusé : recommencer en une touche si cet appareil se souvient du produit. */
export function RetryPayment({ orderId, storeHref }: { orderId: string; storeHref: string }) {
  const checkout = useSyncExternalStore(
    never,
    () => recall(orderId),
    () => null,
  );
  return (
    <>
      {checkout ? (
        <Link href={checkout} className={buttonClasses({ size: "lg" })}>
          <RotateCcw aria-hidden strokeWidth={2.2} />
          Réessayer
        </Link>
      ) : null}
      <Link href={storeHref} className={buttonClasses({ size: "lg", variant: checkout ? "secondary" : "primary" })}>
        Retour à la boutique
      </Link>
    </>
  );
}
