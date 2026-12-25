import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { ChevronRight, ExternalLink, Megaphone, MousePointerClick, Paintbrush, Send, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { StoreAvatar } from "@/components/store/store-avatar";
import { StoreBanner, VerifiedName } from "@/components/storefront/store-home";
import { buttonClasses } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/empty-state";
import { CopyButton } from "@/components/ui/share-buttons";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { BUY_BUTTON_STYLES } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { displayUrl, storeUrl } from "@/lib/links";
import { getMyStore, type MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Paramètres" };

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Paramètres" description="Votre boutique, vos outils et votre compte." />
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </Page>
  );
}

const GRID = "grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-4";

type Row = { href: string; icon: LucideIcon; title: string; value: string; /** Service relié : la ligne le dit en vert. */ on?: boolean };

async function Settings() {
  const [store, user, admin] = await Promise.all([getMyStore(), getCurrentUser(), isAdmin()]);
  if (!store) return null;
  const supabase = await createClient();
  const [{ data: row }, { data: secrets }, { data: notif }] = await Promise.all([
    supabase.from("stores").select("meta_pixel_id").eq("id", store.id).single(),
    supabase.from("store_secrets").select("meta_capi_token").eq("store_id", store.id).maybeSingle(),
    supabase.from("store_notification_settings").select("telegram_chat_id, telegram_username").eq("store_id", store.id).maybeSingle(),
  ]);
  const button = BUY_BUTTON_STYLES.find((s) => s.value === store.buyButtonStyle)!;
  const pixel = Boolean(row?.meta_pixel_id);
  const telegram = Boolean(notif?.telegram_chat_id);

  const rows: Row[] = [
    { href: "/dashboard/parametres/apparence", icon: Paintbrush, title: "Apparence", value: "Nom, logo et couleurs" },
    { href: "/dashboard/parametres/bouton", icon: MousePointerClick, title: "Bouton d'achat", value: `Animation\u00a0: ${button.label}` },
    {
      href: "/dashboard/parametres/telegram",
      icon: Send,
      title: "Notifications Telegram",
      value: telegram ? (notif?.telegram_username ? `Connecté, @${notif.telegram_username}` : "Connecté") : "Pas encore connecté",
      on: telegram,
    },
    {
      href: "/dashboard/parametres/meta",
      icon: Megaphone,
      title: "Publicité Meta",
      value: pixel ? (secrets?.meta_capi_token ? "Pixel et API de conversion actifs" : "Pixel actif") : "Pas encore configurée",
      on: pixel,
    },
    { href: "/dashboard/compte", icon: UserRound, title: "Mon compte", value: user?.email ?? "" },
  ];
  if (admin) rows.push({ href: "/admin", icon: ShieldCheck, title: "Administration", value: "Retraits, boutiques, produits" });

  return (
    <div className={GRID}>
      <StoreCard store={store} />
      {/* Téléphone : une liste dans une carte. Ordinateur : une carte par réglage. */}
      <ul className="flex flex-col rounded-card border border-line-strong bg-white p-1.5 lg:grid lg:grid-cols-2 lg:gap-4 lg:border-0 lg:bg-transparent lg:p-0">
        {rows.map((r) => (
          <li key={r.href} className="lg:odd:last:col-span-2">
            <Link
              href={r.href}
              className="pressable relative flex items-center gap-3.5 rounded-[18px] p-2.5 hover:bg-canvas lg:h-full lg:min-h-[136px] lg:flex-col lg:items-start lg:justify-between lg:rounded-[26px] lg:border lg:border-line-strong lg:bg-white lg:p-5 lg:hover:border-field lg:hover:bg-white"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-brand">
                <r.icon aria-hidden className="size-[21px]" strokeWidth={1.8} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col lg:w-full lg:flex-none">
                <span className="text-[15.5px] font-semibold tracking-[-0.015em] lg:text-base">{r.title}</span>
                <span className={cn("truncate text-sm", r.on ? "font-medium text-success" : "text-ink-muted")}>{r.value}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted lg:absolute lg:top-[31px] lg:right-5" strokeWidth={2} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** La boutique telle que la voient les clients, en petit, avec son lien. */
function StoreCard({ store }: { store: MyStore }) {
  const url = storeUrl(store.slug);
  return (
    <section
      aria-label="Ma boutique"
      style={{ "--store": store.accentColor } as CSSProperties}
      className="flex flex-col items-center rounded-card border border-line-strong bg-white p-2 text-center lg:rounded-[26px]"
    >
      <StoreBanner name={store.name} className="h-24 w-full rounded-[18px] lg:h-auto lg:min-h-32 lg:flex-1 lg:rounded-[20px]" markClassName="text-[150px] lg:text-[200px]" />
      <span className="relative -mt-11 rounded-[32px] bg-white p-1.5">
        <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={76} />
      </span>
      <div className="flex w-full flex-col items-center px-3 pt-2 pb-3">
        <strong className="max-w-full text-[21px] leading-tight font-semibold tracking-[-0.03em] text-balance break-words">
          <VerifiedName name={store.name} badge={19} />
        </strong>
        <span className="mt-1 max-w-full truncate text-[14.5px] text-ink-muted">{displayUrl(url)}</span>
        {store.description ? <p className="mt-2.5 line-clamp-3 max-w-[400px] text-[14.5px] text-pretty break-words text-ink-soft">{store.description}</p> : null}
        <div className="mt-[18px] grid w-full grid-cols-2 gap-2.5">
          <CopyButton value={url} label="Copier le lien" className="px-3" />
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", className: "px-3" })}>
            <ExternalLink aria-hidden strokeWidth={1.9} />
            Voir
          </a>
        </div>
      </div>
    </section>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-hidden className={GRID}>
      <SkeletonCard className="h-[330px] lg:h-auto" />
      <SkeletonCard className="h-[340px] lg:h-[440px]" />
    </div>
  );
}
