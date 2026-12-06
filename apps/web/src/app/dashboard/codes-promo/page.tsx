import type { Metadata } from "next";
import { Suspense } from "react";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { PromoManager, type PromoItem } from "./promo-manager";

export const metadata: Metadata = { title: "Codes promo" };

export default function PromoCodesPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:px-8 lg:py-8">
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
        <Promos />
      </Suspense>
    </div>
  );
}

async function Promos() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const [{ data: codes }, { data: products }] = await Promise.all([
    supabase
      .from("promo_codes")
      .select("id, code, type, value, product_id, max_uses, used_count, ends_at, active, products(name)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false }),
    supabase.from("products").select("id, name").eq("store_id", store.id).neq("status", "archived").order("created_at", { ascending: false }),
  ]);

  const now = new Date().toISOString();
  const items: PromoItem[] = (codes ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    value: Number(c.value),
    productId: c.product_id,
    productName: (c.products as unknown as { name: string } | null)?.name ?? null,
    maxUses: c.max_uses,
    usedCount: c.used_count,
    endsAt: c.ends_at,
    expired: c.ends_at != null && c.ends_at < now,
    active: c.active,
  }));

  return <PromoManager items={items} products={products ?? []} currency={store.currency} />;
}
