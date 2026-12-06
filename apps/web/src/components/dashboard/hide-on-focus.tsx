"use client";

import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

/**
 * Parcours « plein écran » sur téléphone (création de produit…) : on masque
 * l'en-tête et la barre du bas pour laisser toute la place au formulaire.
 */
export function isFocusRoute(pathname: string) {
  // Création et modification d'un produit : /dashboard/produits/<…>
  return pathname.startsWith("/dashboard/produits/");
}

export function HideOnFocus({ children }: { children: ReactNode }) {
  // Sous Suspense : sur une route dynamique (/produits/[id]) le chemin n'est connu qu'à l'exécution.
  return (
    <Suspense fallback={null}>
      <Visible>{children}</Visible>
    </Suspense>
  );
}

function Visible({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isFocusRoute(pathname) ? null : <>{children}</>;
}
