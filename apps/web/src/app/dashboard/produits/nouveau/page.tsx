import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { ProductWizard } from "./product-wizard";

export const metadata: Metadata = { title: "Nouveau produit" };

export default function NewProductPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col lg:min-h-0">
      <Suspense fallback={<div aria-hidden className="h-[92px] border-b border-line lg:border-0" />}>
        <WizardLoader />
      </Suspense>
    </div>
  );
}

async function WizardLoader() {
  const store = await getMyStore();
  if (!store) redirect("/creer-boutique");
  return <ProductWizard store={{ id: store.id, slug: store.slug, name: store.name, currency: store.currency }} />;
}
