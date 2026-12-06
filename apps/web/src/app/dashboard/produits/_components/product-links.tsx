"use client";

import { useRef, type ReactNode } from "react";
import { Link2, Share2, ShoppingBag, X } from "lucide-react";
import { markLinkShared } from "@/app/dashboard/actions";
import { CopyButton, ShareButton } from "@/components/ui/share-buttons";
import { cn } from "@/lib/cn";
import { checkoutUrl, displayUrl, productUrl } from "@/lib/links";

/** Les deux liens d'un produit en ligne : paiement direct et page produit. */
export function ProductLinks({ storeSlug, productSlug, name }: { storeSlug: string; productSlug: string; name: string }) {
  return (
    <div className="flex flex-col gap-3">
      <LinkCard
        highlight
        icon={<Link2 aria-hidden className="size-5" strokeWidth={2} />}
        title="Lien de paiement"
        description="L'acheteur arrive directement sur le paiement. Idéal sur WhatsApp, dans vos statuts et vos pubs."
        url={checkoutUrl(storeSlug, productSlug)}
        shareText={`${name} : payez ici en Mobile Money ou par carte 👉`}
      />
      <LinkCard
        icon={<ShoppingBag aria-hidden className="size-5" strokeWidth={1.9} />}
        title="Page du produit"
        description="Présente votre produit : images, description, prix. Idéale pour votre bio et vos publications."
        url={productUrl(storeSlug, productSlug)}
        shareText={`Découvrez ${name} 👉`}
      />
    </div>
  );
}

/** Premier partage : coche l'étape « Partager » de l'accueil. */
const onShared = () => void markLinkShared().catch(() => {});

function LinkCard({
  icon,
  title,
  description,
  url,
  shareText,
  highlight,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  url: string;
  shareText: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-card border p-4 motion-safe:animate-rise",
        highlight ? "border-brand bg-tint/50" : "border-line-strong bg-white",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px]",
            highlight ? "bg-brand text-white" : "bg-tint text-brand",
          )}
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{title}</span>
          <span className="text-[13px] leading-snug text-ink-muted">{description}</span>
        </div>
      </div>
      <div className="truncate rounded-field border border-line-strong bg-white px-3 py-2.5 text-[14px] font-medium select-all">
        {displayUrl(url)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CopyButton value={url} label="Copier" variant={highlight ? "primary" : "secondary"} onDone={onShared} />
        <ShareButton url={url} text={shareText} onDone={onShared} />
      </div>
    </div>
  );
}

/** Icône « partager » qui ouvre une feuille avec les deux liens du produit. */
export function ShareLinksButton({
  storeSlug,
  productSlug,
  name,
  className,
}: {
  storeSlug: string;
  productSlug: string;
  name: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        aria-label={`Partager ${name}`}
        title="Partager"
        onClick={() => dialog.current?.showModal()}
        className={cn(
          "pressable flex size-11 items-center justify-center rounded-field border border-line-strong bg-white text-ink hover:bg-sidebar",
          className,
        )}
      >
        <Share2 aria-hidden className="size-[18px]" strokeWidth={2} />
      </button>

      <dialog
        ref={dialog}
        aria-label={`Partager ${name}`}
        // Toucher le fond ferme la feuille.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className={cn(
          "m-0 mt-auto w-full max-w-none bg-white p-0 text-ink backdrop:bg-ink/40 open:motion-safe:animate-sheet-up",
          "max-h-[90dvh] rounded-t-[20px] sm:m-auto sm:max-w-[460px] sm:rounded-panel",
        )}
      >
        <div className="flex flex-col gap-4 px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-5">
          <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-line-strong sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-[17px] font-bold">Partager</span>
              <span className="truncate text-[13px] text-ink-muted">{name}</span>
            </div>
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => dialog.current?.close()}
              className="pressable -mr-2 flex size-10 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-subtle"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <ProductLinks storeSlug={storeSlug} productSlug={productSlug} name={name} />
        </div>
      </dialog>
    </>
  );
}
