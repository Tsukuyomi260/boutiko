import { PhonePreview } from "@/components/dashboard/phone-preview";
import { StoreHomeView } from "@/components/storefront/store-home";
import type { PublicProductCard, PublicStore } from "@/lib/storefront";
import { storeColors } from "@/lib/theme";

type StorePreviewProps = {
  store: Pick<PublicStore, "name" | "description" | "logoUrl" | "accentColor"> & { bgColor: string };
  products?: PublicProductCard[];
};

/** Page d'accueil de la boutique, telle que la verront les clients. Rien n'y est cliquable. */
export function StorePreview({ store, products = [] }: StorePreviewProps) {
  return (
    <div inert style={storeColors(store)} className="min-h-full bg-[var(--sf-bg)] px-3.5 pt-3.5 pb-8">
      <StoreHomeView store={store} products={products} />
    </div>
  );
}

/** Ordinateur : cette page dans un téléphone, à côté du formulaire. */
export function StorePreviewPanel({ note, className, ...props }: StorePreviewProps & { note: string; className?: string }) {
  return (
    <PhonePreview note={note} className={className}>
      {/* Le cadre fait 308 px : réduit, il montre la page comme sur un téléphone de 360 px. */}
      <div style={{ zoom: 308 / 360 }} className="min-h-full">
        <StorePreview {...props} />
      </div>
    </PhonePreview>
  );
}
