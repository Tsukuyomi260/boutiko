import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/admin";
import { countOpenPayouts } from "@/lib/admin-data";
import { AdminHeader, AdminSidebar, AdminTabs } from "./admin-nav";

export const metadata: Metadata = { title: { default: "Administration", template: "%s · Admin Boutiko" }, robots: { index: false } };

/** Espace réservé à l'équipe Boutiko, avec le même menu que l'espace vendeur. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    // Rien ne s'affiche avant la vérification : un vendeur curieux ne voit qu'une page introuvable.
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  await requireAdmin();
  // Promesse non attendue : la pastille arrive en différé, et une lecture ratée n'affiche rien.
  const badges = { payouts: countOpenPayouts().catch(() => 0) };
  return (
    <div className="flex min-h-dvh bg-canvas">
      <AdminSidebar badges={badges} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader />
        {/* pb : laisse la place à la barre du bas sur téléphone */}
        <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      </div>
      <AdminTabs badges={badges} />
    </div>
  );
}
