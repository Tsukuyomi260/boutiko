"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { CountBadge } from "./count-badge";
import { isActive, sidebarNav } from "./nav";

type SidebarProps = {
  /** Carte de la boutique, rendue côté serveur. */
  storeCard: ReactNode;
  /** Pastilles chargées en différé (nouvelles commandes…). */
  badges: { newOrders?: Promise<number> };
  /** Bas du menu (compte connecté), rendu côté serveur. */
  footer?: ReactNode;
};

/** Menu latéral, visible à partir des écrans larges (lg). */
export function Sidebar({ storeCard, badges, footer }: SidebarProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-sidebar px-3.5 py-5 lg:flex">
      <Link href="/dashboard" className="px-2">
        <Logo />
      </Link>

      {storeCard}

      {/* Sur une route dynamique le chemin arrive à l'exécution : liens sans état actif en attendant. */}
      <Suspense fallback={<NavLinks pathname={null} badges={badges} />}>
        <CurrentNavLinks badges={badges} />
      </Suspense>

      {footer ? <div className="mt-auto">{footer}</div> : null}
    </aside>
  );
}

function CurrentNavLinks({ badges }: { badges: SidebarProps["badges"] }) {
  return <NavLinks pathname={usePathname()} badges={badges} />;
}

function NavLinks({ pathname, badges }: { pathname: string | null; badges: SidebarProps["badges"] }) {
  return (
    <>
      {sidebarNav.map((group) => (
      <nav key={group.label} aria-label={group.label} className="flex flex-col gap-0.5">
        <span className="px-2.5 pb-1.5 text-xs font-medium text-ink-muted">{group.label}</span>
        {group.items.map((item) => {
          const active = pathname !== null && isActive(pathname, item.href);
          const badge = item.badgeKey ? badges[item.badgeKey] : undefined;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              target={item.external ? "_blank" : undefined}
              // Lien qui redirige vers un autre domaine (la boutique) : pas de préchargement.
              prefetch={item.external ? false : undefined}
              className={cn(
                "pressable flex h-10 items-center gap-2.5 rounded-[8px] px-2.5 text-sm",
                active ? "bg-[#ececee] font-semibold text-ink" : "font-medium text-ink-soft hover:bg-subtle hover:text-ink",
              )}
            >
              <Icon aria-hidden className={cn("size-[18px]", active && "text-brand")} strokeWidth={1.8} />
              {item.label}
              {badge ? (
                <CountBadge promise={badge} className="ml-auto rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink" />
              ) : null}
            </Link>
          );
        })}
      </nav>
    ))}
    </>
  );
}
