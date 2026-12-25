import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Card } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/empty-state";
import { LogoMark } from "@/components/ui/logo";
import { formatMoney } from "@/lib/format";
import { getMyProfile, getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { BACK_TO_SETTINGS, TELEGRAM_GRID } from "../shared";
import { TelegramConnection } from "./telegram-connection";

export const metadata: Metadata = { title: "Notifications Telegram" };

export default function TelegramPage() {
  return (
    <Page narrow>
      <PageHeader back={BACK_TO_SETTINGS} title="Telegram" description="Vos ventes, en direct sur votre téléphone." />
      <Suspense fallback={<TelegramSkeleton />}>
        <Settings />
      </Suspense>
    </Page>
  );
}

async function Settings() {
  const [store, { firstName }] = await Promise.all([getMyStore(), getMyProfile()]);
  if (!store) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("store_notification_settings").select("telegram_chat_id, telegram_username").eq("store_id", store.id).maybeSingle();
  return (
    <div className={TELEGRAM_GRID}>
      <TelegramConnection linked={Boolean(data?.telegram_chat_id)} username={data?.telegram_username ?? null} />
      <SampleMessage firstName={firstName ?? ""} amount={formatMoney(5000, store.currency)} />
    </div>
  );
}

/** Exemple du message envoyé à chaque vente (même texte que l'API). */
function SampleMessage({ firstName, amount }: { firstName: string; amount: string }) {
  return (
    <Card as="section" aria-label="Exemple de message" className="flex flex-col gap-3 lg:gap-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-tint">
          <LogoMark size={24} />
        </span>
        <span className="flex flex-col leading-[1.4]">
          <strong className="text-[15.5px] font-semibold tracking-[-0.015em]">Boutiko</strong>
          <span className="text-sm text-ink-muted">À chaque vente payée</span>
        </span>
      </div>
      <div className="flex flex-1 items-center rounded-[20px] bg-[#DCEAF2] p-3.5 lg:p-5">
        <p className="w-full max-w-[300px] rounded-[18px] rounded-bl-[6px] bg-white px-4 py-3 text-[14.5px] leading-[1.55] whitespace-pre-line text-ink">
          🎉 <strong>Great {firstName || "…"}&nbsp;!</strong>
          {"\nTu viens de réaliser une nouvelle vente.\n\n💰 "}
          <strong>{amount}</strong>
          {"\n📦 Votre produit\n👤 Nom du client\n🧾 Commande n° 12"}
        </p>
      </div>
    </Card>
  );
}

function TelegramSkeleton() {
  return (
    <div aria-hidden className={TELEGRAM_GRID}>
      <SkeletonCard className="h-[300px]" />
      <SkeletonCard className="h-[340px]" />
    </div>
  );
}
