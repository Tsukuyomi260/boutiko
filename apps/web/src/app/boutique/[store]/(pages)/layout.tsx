import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { StoreAvatar } from "@/components/store/store-avatar";
import { getStorefront } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";

/** En-tête de la boutique, sur toutes ses pages sauf l'accueil (qui la présente en grand). */
export default function StorePagesLayout({ children, params }: LayoutProps<"/boutique/[store]">) {
  return (
    <>
      <header className="mx-auto flex h-[70px] w-full max-w-[1128px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-[84px]">
        {/* À part, pour ne pas retarder l'ouverture de la page. */}
        <Suspense fallback={<span aria-hidden className="h-[42px] w-44 rounded-[14px] bg-black/4" />}>
          <StoreLink params={params} />
        </Suspense>
        <span className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-white pr-4 pl-3.5 text-sm font-medium text-ink-soft sm:flex">
          <Lock aria-hidden className="size-4" strokeWidth={2} />
          Paiement sécurisé
        </span>
      </header>
      <main className="flex-1">{children}</main>
    </>
  );
}

async function StoreLink({ params }: { params: LayoutProps<"/boutique/[store]">["params"] }) {
  const { store: slug } = await params;
  const front = await getStorefront(slug);
  if (!front) notFound();
  const { store } = front;
  const base = await storeBasePath(slug);
  return (
    <Link href={base || "/"} className="pressable flex min-w-0 items-center gap-3 rounded-[14px]">
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={42} />
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-[17px] font-semibold tracking-[-0.025em]">{store.name}</span>
        <VerifiedBadge size={18} className="shrink-0" />
      </span>
    </Link>
  );
}
