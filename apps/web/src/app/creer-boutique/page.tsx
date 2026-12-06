import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { DEFAULT_COUNTRY, DEFAULT_STORE_COLOR, findCountry } from "@/lib/countries";
import { getMyProfile, getMyStore } from "@/lib/store";
import { StoreWizard, type WizardStep } from "./wizard";

export const metadata: Metadata = {
  title: "Créer ma boutique",
  robots: { index: false },
};

export default function CreateStorePage({ searchParams }: PageProps<"/creer-boutique">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <Suspense fallback={<WizardSkeleton />}>
        <WizardLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function WizardLoader({ searchParams }: { searchParams: PageProps<"/creer-boutique">["searchParams"] }) {
  await requireUser();
  const [store, profile, params] = await Promise.all([getMyStore(), getMyProfile(), searchParams]);
  const etape = typeof params.etape === "string" ? params.etape : undefined;

  let step: WizardStep = 1;
  if (store) {
    // Boutique déjà créée : on ne reprend que les étapes de finition, sinon tableau de bord.
    if (etape === "3") step = 3;
    else if (etape === "4") step = 4;
    else if (etape === "fin") step = "done";
    else redirect("/dashboard");
  } else if (profile.fullName) {
    step = 2;
  }

  return (
    <StoreWizard
      initialStep={step}
      initial={{
        storeId: store?.id ?? null,
        fullName: profile.fullName ?? "",
        country: findCountry(store?.country) ? store!.country! : DEFAULT_COUNTRY,
        name: store?.name ?? "",
        slug: store?.slug ?? "",
        accentColor: store?.accentColor.toUpperCase() ?? DEFAULT_STORE_COLOR,
        logoUrl: store?.logoUrl ?? null,
        description: store?.description ?? "",
      }}
    />
  );
}

function WizardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3.5 px-4 pt-4">
      <div className="h-8" />
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="h-1 rounded-full bg-line-strong" />
        ))}
      </div>
    </div>
  );
}
