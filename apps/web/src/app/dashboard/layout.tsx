import { Suspense } from "react";
import { SidebarAccount, SidebarAccountSkeleton } from "@/components/dashboard/account";
import { HideOnFocus } from "@/components/dashboard/hide-on-focus";
import { MobileHeader } from "@/components/dashboard/mobile-header";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { Sidebar } from "@/components/dashboard/sidebar";
import {
  HeaderStore,
  HeaderStoreSkeleton,
  SidebarStore,
  SidebarStoreSkeleton,
  StoreGate,
} from "@/components/dashboard/store-identity";
import { getNewOrdersCount } from "@/lib/dashboard";
import { getMyStore } from "@/lib/store";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Promesse non attendue : la pastille arrive en différé sans bloquer la page.
  const badges = { newOrders: newOrdersForMe() };

  return (
    <div className="flex min-h-dvh">
      {/* Pas encore de boutique → création guidée. */}
      <Suspense fallback={null}>
        <StoreGate />
      </Suspense>
      <Sidebar
        storeCard={
          <Suspense fallback={<SidebarStoreSkeleton />}>
            <SidebarStore />
          </Suspense>
        }
        badges={badges}
        footer={
          <Suspense fallback={<SidebarAccountSkeleton />}>
            <SidebarAccount />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <HideOnFocus>
          <MobileHeader
            storeSlot={
              <Suspense fallback={<HeaderStoreSkeleton />}>
                <HeaderStore />
              </Suspense>
            }
          />
        </HideOnFocus>
        {/* pb : laisse la place à la barre du bas sur téléphone */}
        <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      </div>
      <HideOnFocus>
        <MobileNav badges={badges} />
      </HideOnFocus>
    </div>
  );
}

async function newOrdersForMe(): Promise<number> {
  const store = await getMyStore();
  return store ? getNewOrdersCount(store.id) : 0;
}
