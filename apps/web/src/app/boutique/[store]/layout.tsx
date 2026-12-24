import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { Lock } from "lucide-react";
import { MetaPixel } from "@/components/storefront/meta-pixel";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { StoreAvatar } from "@/components/store/store-avatar";
import { CARD_ENABLED } from "@/lib/payment-networks";
import { getStorefront } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

/** Habillage de la boutique publique : en-tête, pied de page, pixel Meta. */
export default function StoreLayout({ children, params }: LayoutProps<"/boutique/[store]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ params, children }: { params: LayoutProps<"/boutique/[store]">["params"]; children: React.ReactNode }) {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) notFound();
  const { store } = front;
  const base = await storeBasePath(slug);

  return (
    <div
      data-sf-shell
      className="flex min-h-dvh flex-col bg-[var(--sf-bg)]"
      style={{ "--store": store.accentColor, "--sf-bg": store.bgColor } as CSSProperties}
    >
      <header className="border-b border-line bg-[var(--sf-bg)]">
        <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center gap-3 px-4 sm:px-6">
          <Link href={base || "/"} className="pressable flex min-w-0 items-center gap-2.5 rounded-field">
            <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={36} />
            <span className="truncate text-[15px] font-bold tracking-[-0.01em]">{store.name}</span>
            <VerifiedBadge size={16} className="shrink-0" />
          </Link>
          <span className="ml-auto hidden items-center gap-1.5 text-xs font-medium text-ink-muted sm:flex">
            <Lock aria-hidden className="size-3.5" strokeWidth={2.2} />
            Paiement sécurisé
          </span>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-[color-mix(in_srgb,var(--sf-bg)_94%,#000)]">
        <div className="mx-auto flex w-full max-w-[1080px] flex-col items-center gap-1.5 px-4 py-6 text-center text-xs text-ink-muted sm:flex-row sm:justify-between sm:px-6 sm:text-left">
          <span>
            © {store.name} · Paiement par Mobile Money{CARD_ENABLED ? " et carte bancaire" : ""}
          </span>
          <a href="https://boutiko.site" className="font-semibold text-ink-soft hover:text-ink">
            Propulsé par Boutiko
          </a>
        </div>
      </footer>

      {store.metaPixelId ? <MetaPixel pixelId={store.metaPixelId} /> : null}
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div aria-hidden className="flex min-h-dvh flex-col">
      <div className="h-16 border-b border-line" />
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 py-8 sm:px-6">
        <div className="h-8 w-48 rounded-field bg-subtle" />
        <div className="h-4 w-72 rounded-field bg-subtle" />
      </div>
    </div>
  );
}
