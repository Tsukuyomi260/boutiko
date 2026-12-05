import { Suspense } from "react";
import { SidebarAccount, SidebarAccountSkeleton } from "@/components/dashboard/account";
import { MobileHeader } from "@/components/dashboard/mobile-header";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { Sidebar } from "@/components/dashboard/sidebar";
import { stats, store } from "@/lib/mock/dashboard";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const badges = { newOrders: stats.newOrders };

  return (
    <div className="flex min-h-dvh">
      <Sidebar
        store={store}
        badges={badges}
        footer={
          <Suspense fallback={<SidebarAccountSkeleton />}>
            <SidebarAccount />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader store={store} />
        {/* pb : laisse la place à la barre du bas sur téléphone */}
        <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      </div>
      <MobileNav badges={badges} />
    </div>
  );
}
