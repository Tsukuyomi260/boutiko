"use client";

import { usePathname } from "next/navigation";
import { PackageX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Produit ou commande introuvable : retour à l'accueil de la boutique (sous-domaine ou aperçu). */
export default function StorePageNotFound() {
  const pathname = usePathname() ?? "/";
  const home = pathname.replace(/\/(p|payer|merci)\/.*$/, "") || "/";
  const order = pathname.includes("/merci/");
  return (
    <div className="mx-auto w-full max-w-[560px] px-3.5 pt-4 sm:px-6 lg:pt-10">
      <EmptyState
        icon={PackageX}
        title={order ? "Commande introuvable" : "Produit introuvable"}
        titleAs="h1"
        action={<ButtonLink href={home}>Voir la boutique</ButtonLink>}
      >
        {order ? "Ce lien est incomplet. Copiez-le en entier, puis réessayez." : "Ce produit n'est plus en vente, ou le lien est incorrect."}
      </EmptyState>
    </div>
  );
}
