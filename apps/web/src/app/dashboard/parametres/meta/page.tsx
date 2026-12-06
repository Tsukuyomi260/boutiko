import type { Metadata } from "next";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { SettingsHeader } from "../settings-header";
import { MetaSettingsForm } from "./meta-settings-form";

export const metadata: Metadata = { title: "Publicité Meta" };

export default function MetaPage() {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8">
      <SettingsHeader title="Publicité Meta" description="Pixel et API de conversion (Facebook, Instagram)." />
      <Suspense fallback={<div aria-hidden className="h-[420px] rounded-card bg-subtle" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const [{ data: row }, { data: secrets }] = await Promise.all([
    supabase.from("stores").select("meta_pixel_id").eq("id", store.id).single(),
    supabase.from("store_secrets").select("meta_capi_token, meta_test_event_code").eq("store_id", store.id).maybeSingle(),
  ]);
  return (
    <MetaSettingsForm
      initial={{
        pixelId: (row?.meta_pixel_id as string | null) ?? "",
        hasToken: Boolean(secrets?.meta_capi_token),
        testEventCode: (secrets?.meta_test_event_code as string | null) ?? "",
      }}
    />
  );
}
