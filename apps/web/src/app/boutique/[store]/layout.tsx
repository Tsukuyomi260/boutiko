import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { MetaPixel } from "@/components/storefront/meta-pixel";
import { LogoMark } from "@/components/ui/logo";
import { CARD_ENABLED } from "@/lib/payment-networks";
import { getStorefront } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";
import { DEFAULT_BG, storeColors } from "@/lib/theme";

type Props = LayoutProps<"/boutique/[store]">;

/** Barre du navigateur : le fond de la boutique. */
export async function generateViewport({ params }: Props): Promise<Viewport> {
  const front = await getStorefront(storeFromParam((await params).store).slug);
  return { themeColor: front?.store.bgColor ?? DEFAULT_BG };
}

/**
 * Cadre de la boutique publique : ses couleurs, le pied de page, le pixel Meta.
 * Pas de Suspense : ces pages sont écrites d'avance, elles arrivent entières.
 */
export default async function StoreLayout({ children, params }: Props) {
  const front = await getStorefront(storeFromParam((await params).store).slug);
  if (!front) notFound();
  const { store } = front;

  return (
    <div data-sf-shell className="flex min-h-dvh flex-col bg-[var(--sf-bg)]" style={storeColors(store)}>
      {children}

      <footer data-hide-buy-bar className="mx-auto mt-10 w-full max-w-[1128px] px-4 sm:px-6 lg:mt-16">
        <div className="flex flex-col items-center gap-4 border-t border-black/8 pt-6 pb-8 text-sm text-ink-muted sm:flex-row sm:justify-between">
          <span className="text-center">
            © {store.name}. Paiement par Mobile Money{CARD_ENABLED ? " et carte bancaire" : ""}.
          </span>
          <a
            href="https://boutiko.site"
            className="pressable flex h-11 items-center gap-2 rounded-full border border-line-strong bg-white pr-4 pl-3 text-ink-soft hover:border-field"
          >
            <LogoMark size={22} />
            <span>
              Créé avec <strong className="font-semibold text-ink">Boutiko</strong>
            </span>
          </a>
        </div>
      </footer>

      {store.metaPixelId ? <MetaPixel pixelId={store.metaPixelId} /> : null}
    </div>
  );
}
