import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LogoMark } from "@/components/ui/logo";
import { WizardSkeleton } from "@/components/wizard";
import { requireUser } from "@/lib/auth";
import { DEFAULT_COUNTRY, DEFAULT_STORE_COLOR, findCountry } from "@/lib/countries";
import { getMyProfile, getMyStore, hasProducts } from "@/lib/store";
import { DONE_KEY, STEP_KEYS } from "./steps";
import { StoreWizard } from "./wizard";

export const metadata: Metadata = {
  title: "Créer ma boutique",
  robots: { index: false },
};

type Props = Pick<PageProps<"/creer-boutique">, "searchParams">;

export default function CreateStorePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<WizardSkeleton lead={<LogoMark size={40} />} title="Créer ma boutique" />}>
      <Loader searchParams={searchParams} />
    </Suspense>
  );
}

async function Loader({ searchParams }: Props) {
  const user = await requireUser();
  const [store, { fullName }, { etape }] = await Promise.all([getMyStore(), getMyProfile(), searchParams]);
  const asked = STEP_KEYS.indexOf(String(etape)) + 1;
  const finished = etape === DONE_KEY;
  // Boutique déjà créée : on ne revient ici que par un rechargement, avant le premier produit.
  if (store && ((!asked && !finished) || (await hasProducts(store.id)))) redirect("/dashboard");

  // Sans boutique, toujours la première étape : le pays, qui fixe la devise, n'est pas encore enregistré.
  const start = store ? asked || STEP_KEYS.length : 1;
  // Pays proposé : celui de la connexion (en-tête posé par Vercel).
  const country = findCountry(store?.country) ?? findCountry((await headers()).get("x-vercel-ip-country"));

  return (
    <StoreWizard
      start={start}
      finished={finished && Boolean(store)}
      initial={{
        storeId: store?.id ?? null,
        email: user.email,
        fullName: fullName ?? "",
        country: country?.code ?? DEFAULT_COUNTRY,
        name: store?.name ?? "",
        slug: store?.slug ?? null,
        description: store?.description ?? "",
        accentColor: store?.accentColor.toUpperCase() ?? DEFAULT_STORE_COLOR,
        logoUrl: store?.logoUrl ?? null,
      }}
    />
  );
}
