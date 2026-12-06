import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreAvatar } from "@/components/store/store-avatar";
import { storeHost } from "@/lib/slug";
import { getMyProfile, getMyStore } from "@/lib/store";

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

/** Carte boutique du menu latéral (grands écrans). */
export async function SidebarStore() {
  const store = await getMyStore();
  if (!store) return <SidebarStoreSkeleton />;
  return (
    <Link
      href="/dashboard/parametres/apparence"
      className="flex items-center gap-2.5 rounded-field border border-line-strong bg-white p-2.5 transition-colors hover:border-[#c9c9cd]"
    >
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={32} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-semibold">{store.name}</span>
        <span className="truncate text-xs text-ink-muted">{storeHost(store.slug)}</span>
      </span>
    </Link>
  );
}

export function SidebarStoreSkeleton() {
  return <div aria-hidden className="h-[54px] rounded-field border border-line-strong bg-white" />;
}

/** Nom et adresse de la boutique dans l'en-tête du téléphone. */
export async function HeaderStore() {
  const store = await getMyStore();
  if (!store) return <HeaderStoreSkeleton />;
  return (
    <Link href="/dashboard/parametres/apparence" className="flex min-w-0 flex-col leading-tight">
      <span className="truncate text-[15px] font-bold">{store.name}</span>
      <span className="truncate text-xs text-ink-muted">{storeHost(store.slug)}</span>
    </Link>
  );
}

export function HeaderStoreSkeleton() {
  return (
    <span aria-hidden className="flex flex-col gap-1.5">
      <span className="h-3.5 w-28 rounded bg-subtle" />
      <span className="h-3 w-36 rounded bg-subtle" />
    </span>
  );
}

/** « Bonjour Awa ». */
export async function Greeting() {
  const { firstName } = await getMyProfile();
  return <>{firstName ? `Bonjour ${firstName}` : "Bonjour"}</>;
}

/** Initiale du vendeur dans la pastille ronde. */
export async function OwnerInitial() {
  const [{ firstName }, store] = await Promise.all([getMyProfile(), getMyStore()]);
  return <>{(firstName ?? store?.name ?? "B").charAt(0).toUpperCase()}</>;
}
