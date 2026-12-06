import type { Metadata } from "next";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { SettingsHeader } from "../settings-header";
import { TelegramSettings } from "./telegram-settings";

export const metadata: Metadata = { title: "Notifications Telegram" };

export default function TelegramPage() {
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8">
      <SettingsHeader title="Notifications Telegram" description="Ventes, échecs et retraits, en direct sur votre téléphone." />
      <Suspense fallback={<div aria-hidden className="h-[300px] rounded-panel bg-subtle" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("store_notification_settings")
    .select("telegram_chat_id, telegram_username, notify_sales, notify_failures, notify_payouts")
    .eq("store_id", store.id)
    .maybeSingle();
  return (
    <TelegramSettings
      linked={Boolean(data?.telegram_chat_id)}
      username={data?.telegram_username ?? null}
      prefs={{ sales: data?.notify_sales ?? true, failures: data?.notify_failures ?? true, payouts: data?.notify_payouts ?? true }}
    />
  );
}
