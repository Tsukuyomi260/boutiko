"use client";

import { useRef } from "react";
import { Link2, Share2, ShoppingBag } from "lucide-react";
import { markLinkShared } from "@/app/dashboard/actions";
import { LinkCard } from "@/components/store/link-card";
import { Button, IconButton } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/share-buttons";
import { Sheet } from "@/components/ui/sheet";
import { checkoutUrl, productUrl } from "@/lib/links";

type ProductRef = { storeSlug: string; productSlug: string; name: string };

/** Premier partage : coche l'étape « Partager » de l'accueil. */
const onShared = () => void markLinkShared().catch(() => {});

/** Les deux liens d'un produit en ligne : paiement direct et page produit. */
export function ProductLinks({ storeSlug, productSlug, name }: ProductRef) {
  return (
    <div className="flex flex-col gap-3">
      <LinkCard
        recommended
        icon={Link2}
        title="Lien de paiement"
        description="Le client arrive directement au paiement. Idéal sur WhatsApp, en statut et dans vos pubs."
        url={checkoutUrl(storeSlug, productSlug)}
        shareText={`${name} : payez ici par Mobile Money 👉`}
        onShared={onShared}
      />
      <LinkCard
        icon={ShoppingBag}
        title="Page du produit"
        description="Images, description et prix. Idéale pour votre bio et vos publications."
        url={productUrl(storeSlug, productSlug)}
        shareText={`Découvrez ${name} 👉`}
        onShared={onShared}
      />
    </div>
  );
}

/** Bouton « Partager » : ouvre les deux liens du produit. Sans libellé visible : `iconOnly`. */
export function ShareLinksButton({ iconOnly, className, ...product }: ProductRef & { iconOnly?: boolean; className?: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const open = () => sheet.current?.showModal();
  return (
    <>
      {iconOnly ? (
        <IconButton label={`Partager ${product.name}`} onClick={open} className={className}>
          <Share2 aria-hidden strokeWidth={2} />
        </IconButton>
      ) : (
        <Button variant="soft" onClick={open} className={className} aria-label={`Partager ${product.name}`}>
          <Share2 aria-hidden strokeWidth={2} />
          Partager
        </Button>
      )}
      <Sheet ref={sheet} title="Partager" description={product.name}>
        <ProductLinks {...product} />
      </Sheet>
    </>
  );
}

/** Copie le lien de paiement sans ouvrir la feuille de partage. */
export function CopyPaymentLink({ storeSlug, productSlug, className }: Omit<ProductRef, "name"> & { className?: string }) {
  return <CopyButton value={checkoutUrl(storeSlug, productSlug)} label="Copier le lien" onDone={onShared} className={className} />;
}
