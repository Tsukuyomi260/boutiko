"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Parcours « plein écran » sur téléphone (création de produit…) : on masque
 * l'en-tête et la barre du bas pour laisser toute la place au formulaire.
 */
export const FOCUS_ROUTES = ["/dashboard/produits/nouveau"];

export function isFocusRoute(pathname: string) {
  return FOCUS_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

export function HideOnFocus({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isFocusRoute(pathname) ? null : <>{children}</>;
}
