import type { Metadata } from "next";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { SettingsHeader } from "../settings-header";
import { AppearanceEditor } from "./appearance-editor";
import { OtherProductsToggle } from "./other-products-toggle";

export const metadata: Metadata = { title: "Apparence" };

export default function AppearancePage() {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8">
      <SettingsHeader title="Apparence" description="Logo, couleurs et pages produit de votre boutique." />
      <Suspense fallback={<div aria-hidden className="h-[480px] rounded-card bg-subtle" />}>
        <Editor />
      </Suspense>
    </div>
  );
}

async function Editor() {
  const store = await getMyStore();
  if (!store) return null;
  return (
    <div className="flex flex-col gap-5">
      <OtherProductsToggle initial={store.showOtherProducts} />
      <AppearanceEditor
        storeId={store.id}
        name={store.name}
        initial={{ logoUrl: store.logoUrl, accentColor: store.accentColor, bgColor: store.bgColor }}
      />
    </div>
  );
}
