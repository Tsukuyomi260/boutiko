"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PackageX } from "lucide-react";

/** Produit introuvable : retour à l'accueil de la boutique (sous-domaine ou aperçu). */
export default function ProductNotFound() {
  const pathname = usePathname() ?? "/";
  const home = pathname.replace(/\/(p|payer)\/.*$/, "") || "/";
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
        <PackageX aria-hidden className="size-6" strokeWidth={1.8} />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">Produit introuvable</h1>
        <p className="max-w-[340px] text-sm text-ink-muted">Ce produit n&apos;est plus en vente ou le lien est incorrect.</p>
      </div>
      <Link href={home} className="text-sm font-semibold text-brand-2 hover:text-brand">
        Voir les autres produits
      </Link>
    </div>
  );
}
