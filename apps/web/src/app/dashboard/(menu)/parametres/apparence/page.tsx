import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { SkeletonCard } from "@/components/ui/empty-state";
import { getMyStore } from "@/lib/store";
import { getStorefront } from "@/lib/storefront";
import { APPEARANCE_GRID, BACK_TO_SETTINGS } from "../shared";
import { AppearanceEditor } from "./appearance-editor";

export const metadata: Metadata = { title: "Apparence" };

export default function AppearancePage() {
  return (
    <Page>
      <PageHeader back={BACK_TO_SETTINGS} title="Apparence" description="Ce que voient vos clients." />
      <Suspense fallback={<AppearanceSkeleton />}>
        <Editor />
      </Suspense>
    </Page>
  );
}

async function Editor() {
  const store = await getMyStore();
  if (!store) return null;
  // Les vrais produits en ligne remplissent l'aperçu.
  const front = await getStorefront(store.slug);
  return <AppearanceEditor store={store} products={front?.products.slice(0, 6) ?? []} />;
}

function AppearanceSkeleton() {
  return (
    <div aria-hidden className={APPEARANCE_GRID}>
      <div className="flex flex-col gap-3 lg:gap-4">
        <SkeletonCard className="h-[330px]" />
        <SkeletonCard className="h-[180px]" />
        <SkeletonCard className="h-[190px]" />
      </div>
      <div className="h-[600px] rounded-panel bg-tint-strong max-lg:hidden" />
    </div>
  );
}
