import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/share-buttons";
import { displayUrl, storeUrl } from "@/lib/links";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_BUY_BUTTON_STYLE, isBuyButtonStyle } from "@/lib/buy-button";
import { BuyButtonPicker } from "./buy-button-picker";
import { MetaSettingsForm } from "./meta-settings-form";

export const metadata: Metadata = { title: "Paramètres" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-5 sm:px-6 lg:gap-6 lg:py-8">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Paramètres</h1>
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const [{ data: row }, { data: secrets }] = await Promise.all([
    supabase.from("stores").select("meta_pixel_id, buy_button_style").eq("id", store.id).single(),
    supabase.from("store_secrets").select("meta_capi_token, meta_test_event_code").eq("store_id", store.id).maybeSingle(),
  ]);
  const url = storeUrl(store.slug);

  return (
    <>
      <section aria-labelledby="store-title" className="flex flex-col gap-3">
        <h2 id="store-title" className="text-base font-bold">
          Votre boutique
        </h2>
        <Card className="flex flex-col gap-3 border-line-strong">
          <div className="flex items-center gap-3">
            <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={44} />
            <div className="flex min-w-0 flex-col">
              <strong className="truncate text-[15px] font-semibold">{store.name}</strong>
              <span className="truncate text-[13px] text-brand-2">{displayUrl(url)}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <CopyButton value={url} label="Copier le lien" />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable flex h-11 items-center justify-center gap-2 rounded-field border border-line-strong bg-white px-4 text-sm font-semibold hover:bg-sidebar"
            >
              <ExternalLink aria-hidden className="size-4" strokeWidth={2} />
              Voir
            </a>
          </div>
        </Card>
      </section>

      <BuyButtonPicker
        initial={isBuyButtonStyle(row?.buy_button_style) ? row.buy_button_style : DEFAULT_BUY_BUTTON_STYLE}
        color={store.accentColor}
      />

      <MetaSettingsForm
        initial={{
          pixelId: (row?.meta_pixel_id as string | null) ?? "",
          hasToken: Boolean(secrets?.meta_capi_token),
          testEventCode: (secrets?.meta_test_event_code as string | null) ?? "",
        }}
      />
    </>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      <div className="h-[150px] rounded-card border border-line-strong" />
      <div className="h-[420px] rounded-card border border-line-strong" />
    </div>
  );
}
