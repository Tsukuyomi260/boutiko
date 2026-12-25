import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MetaPixel } from "@/components/storefront/meta-pixel";
import { LogoMark } from "@/components/ui/logo";
import { CARD_ENABLED } from "@/lib/payment-networks";
import { getStorefront } from "@/lib/storefront";
import { storeColors } from "@/lib/theme";

/** Cadre de la boutique publique : ses couleurs, le pied de page, le pixel Meta. */
export default function StoreLayout({ children, params }: LayoutProps<"/boutique/[store]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ params, children }: { params: LayoutProps<"/boutique/[store]">["params"]; children: React.ReactNode }) {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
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
