import type { Metadata } from "next";
import { Suspense } from "react";
import { DEFAULT_BUY_BUTTON_STYLE, isBuyButtonStyle } from "@/lib/buy-button";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { SettingsHeader } from "../settings-header";
import { BuyButtonPicker } from "./buy-button-picker";

export const metadata: Metadata = { title: "Bouton d'achat" };

export default function BuyButtonPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8">
      <SettingsHeader title="Bouton d'achat" description="Choisissez son animation. Touchez un aperçu pour voir l'effet au clic." />
      <Suspense fallback={<div aria-hidden className="h-[420px] rounded-card bg-subtle" />}>
        <Picker />
      </Suspense>
    </div>
  );
}

async function Picker() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("stores").select("buy_button_style").eq("id", store.id).single();
  const style = isBuyButtonStyle(data?.buy_button_style) ? data.buy_button_style : DEFAULT_BUY_BUTTON_STYLE;
  return <BuyButtonPicker initial={style} color={store.accentColor} />;
}
