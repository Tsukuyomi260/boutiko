"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { CountBadge } from "./count-badge";
import { ADD_PRODUCT_HREF, isActive, mobileTabs, type NavBadges, type NavItem } from "./nav";

/** Barre collée en bas de l'écran, à portée du pouce (téléphone et tablette). Le nombre de colonnes se règle avec `className`. */
export function TabBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <nav
      aria-label="Navigation principale"
      className={cn("fixed inset-x-0 bottom-0 z-40 grid items-center border-t border-line-strong bg-white px-2 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden", className)}
    >
      {children}
    </nav>
  );
}

export function TabLink({ item, pathname, badges }: { item: NavItem; pathname: string | null; badges: NavBadges }) {
  const active = pathname !== null && [item.href, ...(item.also ?? [])].some((href) => isActive(pathname, href));
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "pressable flex h-[58px] flex-col items-center justify-center gap-1 text-xs font-semibold max-[379px]:text-[11.5px] max-[379px]:tracking-[-0.02em]",
        active ? "text-ink" : "text-ink-muted",
      )}
    >
      <span className={cn("relative flex h-8 w-[52px] items-center justify-center rounded-full transition-colors", active && "bg-dark text-white")}>
        <Icon aria-hidden className="size-[21px]" strokeWidth={1.9} />
        <CountBadge
          name={item.badge}
          badges={badges}
          className="absolute -top-[3px] right-[3px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-accent px-[3px] text-[11px] leading-none font-bold text-accent-ink"
        />
      </span>
      {item.label}
    </Link>
  );
}

/** Barre du vendeur. Le bouton central sert l'action la plus fréquente : ajouter un produit. */
export function MobileNav({ badges }: { badges: NavBadges }) {
  return (
    <Suspense fallback={<Bar pathname={null} badges={badges} />}>
      <CurrentBar badges={badges} />
    </Suspense>
  );
}

function CurrentBar({ badges }: { badges: NavBadges }) {
  return <Bar pathname={usePathname()} badges={badges} />;
}

function Bar(props: { pathname: string | null; badges: NavBadges }) {
  const [first, second, third, fourth] = mobileTabs;
  return (
    <TabBar className="grid-cols-5">
      <TabLink item={first} {...props} />
      <TabLink item={second} {...props} />
      <Link
        href={ADD_PRODUCT_HREF}
        aria-label="Ajouter un produit"
        className="pressable flex size-14 items-center justify-center justify-self-center rounded-full bg-brand text-white hover:bg-brand-hover active:[&_svg]:rotate-90 [&_svg]:transition-transform [&_svg]:duration-300"
      >
        <Plus aria-hidden className="size-[25px]" strokeWidth={2.3} />
      </Link>
      <TabLink item={third} {...props} />
      <TabLink item={fourth} {...props} />
    </TabBar>
  );
}
