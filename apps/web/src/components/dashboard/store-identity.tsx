import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreAvatar } from "@/components/store/store-avatar";
import { storeHost } from "@/lib/slug";
import { getMyProfile, getMyStore } from "@/lib/store";
import { HeaderTitle } from "./header-title";
import { MY_STORE_HREF } from "./nav";

/*
 * Éléments du tableau de bord liés à la boutique du vendeur.
 * Ils lisent la session : chacun se place dans un <Suspense>.
 */

/** Sans boutique, le vendeur est envoyé vers la création guidée. */
export async function StoreGate() {
  const store = await getMyStore();
  if (!store) redirect("/creer-boutique");
  return null;
}

/** Carte de la boutique : ouvre son adresse publique dans un nouvel onglet. */
export async function StoreCard() {
  const store = await getMyStore();
  if (!store) return <StoreCardSkeleton />;
  return (
    // Redirige vers un autre domaine (la boutique) : lien simple, sans préchargement.
    <a
      href={MY_STORE_HREF}
      target="_blank"
      className="pressable flex shrink-0 items-center gap-[11px] rounded-[20px] border border-line-strong bg-white py-[11px] pr-3.5 pl-[11px] hover:bg-line short:py-1.5 short:pl-1.5"
    >
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14.5px] leading-[1.35] font-bold">{store.name}</span>
        <span className="text-[12.5px] leading-[1.4] text-ink-muted">Voir ma boutique</span>
      </span>
      <ExternalLink aria-hidden className="size-[17px] shrink-0 text-ink-soft" strokeWidth={2} />
    </a>
  );
}

export function StoreCardSkeleton() {
  return <div aria-hidden className="h-16 shrink-0 rounded-[20px] border border-line-strong bg-white short:h-[54px]" />;
}

/** En-tête du téléphone : logo de la boutique et deux lignes (« Bonjour Awa » sur l'accueil). */
export async function HeaderStore() {
  const [store, { firstName }] = await Promise.all([getMyStore(), getMyProfile()]);
  if (!store) return <HeaderStoreSkeleton />;
  return (
    <Link href="/dashboard/parametres/apparence" className="flex min-w-0 items-center gap-[11px]">
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={44} />
      <HeaderTitle greeting={firstName ? `Bonjour ${firstName}` : "Bonjour"} storeName={store.name} host={storeHost(store.slug)} />
    </Link>
  );
}

export function HeaderStoreSkeleton() {
  return (
    <span aria-hidden className="flex items-center gap-[11px]">
      <span className="size-11 rounded-[15px] bg-tint-strong" />
      <span className="flex flex-col gap-2">
        <span className="h-4 w-28 rounded-full bg-tint-strong" />
        <span className="h-3 w-20 rounded-full bg-tint-strong" />
      </span>
    </span>
  );
}

/** « Bonjour Awa ». */
export async function Greeting() {
  const { firstName } = await getMyProfile();
  return <>{firstName ? `Bonjour ${firstName}` : "Bonjour"}</>;
}
