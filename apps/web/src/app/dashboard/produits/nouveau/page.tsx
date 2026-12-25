import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { EditorSkeleton } from "../_components/editor-skeleton";
import { ProductWizard } from "./product-wizard";

export const metadata: Metadata = { title: "Nouveau produit" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<EditorSkeleton title="Nouveau produit" icon="close" />}>
      <WizardLoader />
    </Suspense>
  );
}

async function WizardLoader() {
  const store = await getMyStore();
  if (!store) redirect("/creer-boutique");
  const { id, slug, name, currency, logoUrl, accentColor, bgColor, buyButtonStyle } = store;
  return <ProductWizard store={{ id, slug, name, currency, logoUrl, accentColor, bgColor, buyButtonStyle }} />;
}
