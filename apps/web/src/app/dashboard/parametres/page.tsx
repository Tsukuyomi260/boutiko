import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { ChevronRight, ExternalLink, Megaphone, MousePointerClick, Palette, Send, ShieldCheck, UserRound } from "lucide-react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { CopyButton } from "@/components/ui/share-buttons";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { BUY_BUTTON_STYLES, isBuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { displayUrl, storeUrl } from "@/lib/links";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Paramètres" };

/** Vue d'ensemble en cartes (bento) : tout tient sur un écran, chaque carte ouvre sa page. */
export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:py-8">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Paramètres</h1>
      <Suspense fallback={<BentoSkeleton />}>
        <Bento />
      </Suspense>
    </div>
  );
}

async function Bento() {
  const [store, user, admin] = await Promise.all([getMyStore(), getCurrentUser(), isAdmin()]);
  if (!store) return null;
  const supabase = await createClient();
  const [{ data: row }, { data: secrets }, { data: notif }] = await Promise.all([
    supabase.from("stores").select("meta_pixel_id, buy_button_style").eq("id", store.id).single(),
    supabase.from("store_secrets").select("meta_capi_token").eq("store_id", store.id).maybeSingle(),
    supabase.from("store_notification_settings").select("telegram_chat_id, telegram_username").eq("store_id", store.id).maybeSingle(),
  ]);
  const url = storeUrl(store.slug);
  const anim = isBuyButtonStyle(row?.buy_button_style) ? row.buy_button_style : "fleche";
  const animLabel = BUY_BUTTON_STYLES.find((s) => s.value === anim)?.label ?? "Flèche";
  const meta = !row?.meta_pixel_id ? null : secrets?.meta_capi_token ? "Pixel + API de conversion" : "Pixel seul";

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" style={{ "--store": store.accentColor } as CSSProperties}>
      {/* Ma boutique : grande carte */}
      <section className="col-span-2 flex flex-col justify-between gap-4 rounded-panel border border-line-strong p-4 lg:row-span-2 lg:p-5">
        <div className="flex items-center gap-3">
          <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={56} />
          <div className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5 text-[17px] font-bold">
              <span className="truncate">{store.name}</span>
              <VerifiedBadge size={16} />
            </span>
            <span className="truncate text-[13px] text-brand-2">{displayUrl(url)}</span>
          </div>
        </div>
        {store.description ? <p className="line-clamp-2 text-sm text-ink-muted">{store.description}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <CopyButton value={url} label="Copier le lien" />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable flex h-11 items-center justify-center gap-2 rounded-field border border-line-strong bg-white px-4 text-sm font-semibold hover:bg-sidebar"
          >
            <ExternalLink aria-hidden className="size-4" strokeWidth={2} />
            Voir
          </a>
        </div>
      </section>

      {/* Apparence */}
      <Tile href="/dashboard/parametres/apparence" icon={<Palette />} title="Apparence" className="col-span-2 sm:col-span-1">
        <span className="flex items-center gap-1.5">
          <span className="size-6 rounded-full ring-1 ring-black/15" style={{ background: store.bgColor }} />
          <span className="size-6 rounded-full" style={{ background: store.accentColor }} />
          <span className="ml-1 text-[13px] text-ink-muted">Logo, couleurs, pages produit</span>
        </span>
      </Tile>

      {/* Bouton d'achat : aperçu vivant (non cliquable) */}
      <Tile href="/dashboard/parametres/bouton" icon={<MousePointerClick />} title="Bouton d'achat" className="col-span-2 sm:col-span-1">
        <span
          className="buy-btn flex h-9 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-bold text-white"
          data-anim={anim}
          style={{ background: "var(--store)" }}
        >
          Acheter <span className="buy-arrow">→</span>
        </span>
        <span className="text-[13px] text-ink-muted">Animation : {animLabel}</span>
      </Tile>

      {/* Meta */}
      <Tile href="/dashboard/parametres/meta" icon={<Megaphone />} title="Publicité Meta" className="col-span-2 sm:col-span-1">
        <span className={cn("flex items-center gap-1.5 text-[13px]", meta ? "font-semibold text-brand" : "text-ink-muted")}>
          <span aria-hidden className={cn("size-2 rounded-full", meta ? "bg-accent" : "bg-line-strong")} />
          {meta ?? "Non configuré"}
        </span>
      </Tile>

      {/* Telegram */}
      <Tile href="/dashboard/parametres/telegram" icon={<Send />} title="Notifications Telegram" className="col-span-2 sm:col-span-1">
        <span className={cn("flex items-center gap-1.5 text-[13px]", notif?.telegram_chat_id ? "font-semibold text-brand" : "text-ink-muted")}>
          <span aria-hidden className={cn("size-2 rounded-full", notif?.telegram_chat_id ? "bg-accent" : "bg-line-strong")} />
          {notif?.telegram_chat_id ? `Connecté${notif.telegram_username ? ` · @${notif.telegram_username}` : ""}` : "Non connecté"}
        </span>
      </Tile>

      {admin ? (
        <Tile href="/admin" icon={<ShieldCheck />} title="Administration" className="col-span-2 sm:col-span-1">
          <span className="text-[13px] text-ink-muted">Retraits, boutiques, chiffres de la plateforme</span>
        </Tile>
      ) : null}

      {/* Compte */}
      <Tile href="/dashboard/compte" icon={<UserRound />} title="Mon compte" className="col-span-2 sm:col-span-1">
        <span className="truncate text-[13px] text-ink-muted">{user?.email}</span>
      </Tile>
    </div>
  );
}

function Tile({ href, icon, title, children, className }: { href: string; icon: ReactNode; title: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "pressable group flex min-h-[132px] flex-col justify-between gap-3 rounded-panel border border-line-strong bg-white p-4 transition-colors hover:border-[#c9c9cd]",
        className,
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-tint text-brand [&_svg]:size-[18px]">
            {icon}
          </span>
          <span className="text-[15px] font-bold">{title}</span>
        </span>
        <ChevronRight aria-hidden className="nudge size-4 text-ink-muted group-hover:translate-x-0.5" />
      </span>
      <span className="flex flex-col gap-2">{children}</span>
    </Link>
  );
}

function BentoSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <div className="col-span-2 h-[280px] rounded-panel bg-subtle lg:row-span-2" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="col-span-2 h-[132px] rounded-panel bg-subtle sm:col-span-1" />
      ))}
    </div>
  );
}
