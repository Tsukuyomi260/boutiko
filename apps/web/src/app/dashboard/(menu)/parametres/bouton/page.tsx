import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { SkeletonCard } from "@/components/ui/empty-state";
import { BUY_BUTTON_STYLES } from "@/lib/buy-button";
import { getMyStore } from "@/lib/store";
import { BACK_TO_SETTINGS, BUTTON_GRID } from "../shared";
import { BuyButtonPicker } from "./buy-button-picker";

export const metadata: Metadata = { title: "Bouton d'achat" };

export default function BuyButtonPage() {
  return (
    <Page narrow>
      <PageHeader back={BACK_TO_SETTINGS} title="Bouton d'achat" description="Choisissez comment il attire l'œil." />
      <Suspense fallback={<PickerSkeleton />}>
        <Picker />
      </Suspense>
    </Page>
  );
}

async function Picker() {
  const store = await getMyStore();
  return store ? <BuyButtonPicker initial={store.buyButtonStyle} color={store.accentColor} /> : null;
}

function PickerSkeleton() {
  return (
    <div aria-hidden className={BUTTON_GRID}>
      {BUY_BUTTON_STYLES.map((s) => (
        <SkeletonCard key={s.value} className="h-[216px]" />
      ))}
    </div>
  );
}
