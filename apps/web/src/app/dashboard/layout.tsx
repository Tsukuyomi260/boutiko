import { Suspense } from "react";
import { StoreGate } from "@/components/dashboard/store-identity";

/**
 * Espace vendeur. Les pages avec le menu sont dans (menu) ; celles qui prennent tout
 * l'écran (création et modification d'un produit) sont directement dans produits/.
 */
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      {/* Pas encore de boutique → création guidée. */}
      <Suspense fallback={null}>
        <StoreGate />
      </Suspense>
      {children}
    </>
  );
}
