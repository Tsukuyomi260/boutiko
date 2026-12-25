import { Suspense, type ReactNode } from "react";
import { SidebarAccount, SidebarAccountSkeleton, SignOutButton } from "@/components/dashboard/account";
import { MobileHeader } from "@/components/dashboard/mobile-header";
import { MobileMenu } from "@/components/dashboard/mobile-menu";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { Sidebar } from "@/components/dashboard/sidebar";
import { HeaderStore, HeaderStoreSkeleton, StoreCard, StoreCardSkeleton } from "@/components/dashboard/store-identity";
import { getNewOrdersCount } from "@/lib/dashboard";
import { getMyStore } from "@/lib/store";

/** Menu latéral (ordinateur) ou en-tête et barre du bas (téléphone), autour de la page. */
export default function MenuLayout({ children }: { children: ReactNode }) {
  // Promesse non attendue : la pastille arrive en différé sans bloquer la page.
  const badges = { newOrders: newOrdersForMe() };
  const storeCard = (
    <Suspense fallback={<StoreCardSkeleton />}>
      <StoreCard />
    </Suspense>
  );

  return (
    <div className="flex min-h-dvh bg-canvas">
      <Sidebar
        storeCard={storeCard}
        badges={badges}
        footer={
          <Suspense fallback={<SidebarAccountSkeleton />}>
            <SidebarAccount />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader
          identity={
            <Suspense fallback={<HeaderStoreSkeleton />}>
              <HeaderStore />
            </Suspense>
          }
          menu={<MobileMenu storeCard={storeCard} badges={badges} footer={<SignOutButton />} />}
        />
        {/* pb : laisse la place à la barre du bas sur téléphone */}
        <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      </div>
      <MobileNav badges={badges} />
    </div>
  );
}

async function newOrdersForMe(): Promise<number> {
  const store = await getMyStore();
  return store ? getNewOrdersCount(store.id) : 0;
}
