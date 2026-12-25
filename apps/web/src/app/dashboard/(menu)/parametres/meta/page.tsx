import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Card, CardHeader } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/empty-state";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { BACK_TO_SETTINGS, META_GRID } from "../shared";
import { MetaSettingsForm } from "./meta-settings-form";

export const metadata: Metadata = { title: "Publicité Meta" };

/** Ce que Meta reçoit de la boutique. Les envois « serveur » demandent le jeton. */
const EVENTS = [
  { name: "PageView", when: "Une page de votre boutique est ouverte", source: "Pixel" },
  { name: "ViewContent", when: "Un produit est consulté", source: "Pixel" },
  { name: "InitiateCheckout", when: "Le paiement est ouvert", source: "Pixel et serveur" },
  { name: "Purchase", when: "Une vente est payée, avec son montant", source: "Pixel et serveur" },
  { name: "PaymentFailed", when: "Un paiement échoue, avec le motif", source: "Serveur" },
];

export default function MetaPage() {
  return (
    <Page>
      <PageHeader back={BACK_TO_SETTINGS} title="Publicité Meta" description="Mesurez vos publicités Facebook et Instagram." />
      <div className={META_GRID}>
        <Suspense fallback={<SkeletonCard className="h-[560px]" />}>
          <Form />
        </Suspense>
        <Card as="section" aria-labelledby="evenements" className="flex flex-col gap-1 pb-2 lg:pb-3">
          <CardHeader id="evenements" title="Événements suivis" description="Meta les reçoit tout seul, dès que le pixel est enregistré." />
          <ul>
            {EVENTS.map((e) => (
              <li key={e.name} className="flex flex-col gap-0.5 border-t border-line py-3 first:border-0">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <strong className="text-[15px] font-semibold tracking-[-0.01em]">{e.name}</strong>
                  <span className="text-[13px] text-ink-muted">{e.source}</span>
                </span>
                <span className="text-sm text-ink-soft">{e.when}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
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
        testCode: (secrets?.meta_test_event_code as string | null) ?? "",
      }}
    />
  );
}
