"use client";

import { Bell, CircleUserRound, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useRef, type ReactNode } from "react";
import { iconButtonClasses } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { CountBadge } from "./count-badge";
import { isActive, navGroups, type NavBadges, type NavItem } from "./nav";

/** Sans l'accueil : son onglet est toujours dans la barre du bas. */
const items: NavItem[] = [
  ...navGroups.flatMap((g) => g.items).filter((i) => i.href !== "/dashboard"),
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/compte", label: "Mon compte", icon: CircleUserRound },
];

/**
 * Menu complet du téléphone, en panneau qui monte du bas : toutes les sections,
 * y compris celles qui ne tiennent pas dans la barre (Clients, Statistiques, Codes promo…).
 */
export function MobileMenu({ storeCard, footer, badges }: { storeCard: ReactNode; footer: ReactNode; badges: NavBadges }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" aria-label="Menu" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} className={iconButtonClasses("size-[46px]")}>
        <Menu aria-hidden strokeWidth={2} />
      </button>
      <Sheet ref={dialog} title="Menu" className="sm:max-w-[480px]">
        {/* Choisir une section ferme le panneau, même si c'est la page déjà ouverte. */}
        <div
          className="flex flex-col gap-4"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) dialog.current?.close();
          }}
        >
          {storeCard}
          <nav aria-label="Toutes les sections">
            <Suspense fallback={<Tiles pathname={null} badges={badges} />}>
              <CurrentTiles badges={badges} />
            </Suspense>
          </nav>
          <div className="border-t border-line-strong pt-2">{footer}</div>
        </div>
      </Sheet>
    </>
  );
}

function CurrentTiles({ badges }: { badges: NavBadges }) {
  return <Tiles pathname={usePathname()} badges={badges} />;
}

function Tiles({ pathname, badges }: { pathname: string | null; badges: NavBadges }) {
  return (
    <ul className="grid grid-cols-3 gap-1">
      {items.map((item) => {
        const active = pathname !== null && isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="pressable flex flex-col items-center gap-1.5 rounded-[18px] px-1 py-2.5 text-[13px] leading-[1.3] font-semibold whitespace-nowrap hover:bg-canvas"
            >
              <span className={cn("relative flex h-12 w-[60px] items-center justify-center rounded-[17px]", active ? "bg-dark text-white" : "bg-tint text-brand")}>
                <Icon aria-hidden className="size-[22px]" strokeWidth={1.8} />
                <CountBadge
                  name={item.badge}
                  badges={badges}
                  className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-accent px-1 text-[11px] leading-none font-bold text-accent-ink"
                />
              </span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
