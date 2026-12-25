"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { CountBadge } from "./count-badge";
import { isActive, navGroups, type NavBadges, type NavGroup } from "./nav";

type SideMenuProps = {
  groups: NavGroup[];
  /** Logo, lien vers l'accueil de l'espace. */
  home: ReactNode;
  /** Sous le logo. */
  top?: ReactNode;
  /** Pastilles chargées en différé (nouvelles commandes…). */
  badges: NavBadges;
  footer?: ReactNode;
};

/*
 * Hauteurs qui suivent celle de la fenêtre : aérées sur un grand écran, serrées sur un
 * portable (630 px), pour que toutes les sections restent visibles sans défiler.
 */
const FLUID =
  "[--gap:clamp(8px,calc((100dvh-600px)*0.06+6px),22px)] [--item:clamp(34px,calc((100dvh-640px)*0.045+34px),44px)] [--pad:clamp(12px,calc((100dvh-630px)*0.055+12px),24px)]";

/** Menu latéral, visible à partir des écrans larges (lg). */
export function SideMenu({ groups, home, top, badges, footer }: SideMenuProps) {
  return (
    <aside className={cn("sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col gap-(--gap) px-4 py-(--pad) lg:flex", FLUID)}>
      <div className="flex h-9 shrink-0 items-center px-2.5">{home}</div>

      {top}

      <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-(--gap) overflow-y-auto px-4 [scrollbar-width:thin]">
        {/* Sur une route dynamique le chemin arrive à l'exécution : liens sans état actif en attendant. */}
        <Suspense fallback={<NavLinks pathname={null} groups={groups} badges={badges} />}>
          <CurrentNavLinks groups={groups} badges={badges} />
        </Suspense>
      </div>

      {footer}
    </aside>
  );
}

/** Menu du vendeur. La carte de la boutique et le compte sont rendus côté serveur. */
export function Sidebar({ storeCard, badges, footer }: { storeCard: ReactNode; badges: NavBadges; footer?: ReactNode }) {
  const home = (
    <Link href="/dashboard" aria-label="Boutiko, vue d'ensemble">
      <Logo />
    </Link>
  );
  return <SideMenu groups={navGroups} home={home} top={storeCard} badges={badges} footer={footer} />;
}

type NavLinksProps = Pick<SideMenuProps, "groups" | "badges">;

function CurrentNavLinks(props: NavLinksProps) {
  return <NavLinks pathname={usePathname()} {...props} />;
}

function NavLinks({ pathname, groups, badges }: NavLinksProps & { pathname: string | null }) {
  return groups.map((group) => (
    <nav key={group.label} aria-label={group.label} className="flex flex-col gap-px">
      <span aria-hidden className="px-3.5 pb-1 text-[12.5px] leading-[1.35] font-semibold text-ink-muted">
        {group.label}
      </span>
      {group.items.map((item) => {
        const active = pathname !== null && isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "pressable flex h-(--item) shrink-0 items-center gap-3 rounded-[15px] px-3.5 text-[14.5px] font-semibold",
              active ? "bg-dark text-white" : "text-ink-soft hover:bg-tint-strong/60 hover:text-ink",
            )}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.8} />
            <span className="flex-1">{item.label}</span>
            <CountBadge
              name={item.badge}
              badges={badges}
              className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-ink"
            />
          </Link>
        );
      })}
    </nav>
  ));
}
