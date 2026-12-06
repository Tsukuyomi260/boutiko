"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { CountBadge } from "./count-badge";
import { ADD_PRODUCT_HREF, isActive, mobileTabs } from "./nav";

/**
 * Barre de navigation du bas, à portée du pouce (téléphone et tablette).
 * Le bouton central vert vif sert l'action la plus fréquente : ajouter un produit.
 */
export function MobileNav({ badges }: { badges: { newOrders?: Promise<number> } }) {
  const pathname = usePathname();
  const [first, second, third, fourth] = mobileTabs;

  const tab = (item: (typeof mobileTabs)[number]) => {
    const active = isActive(pathname, item.href);
    const badge = item.badgeKey ? badges[item.badgeKey] : undefined;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "pressable relative flex flex-col items-center justify-center gap-1 text-[11px]",
          active ? "font-bold text-brand" : "font-medium text-ink-muted",
        )}
      >
        <span
          className={cn(
            "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
            active && "bg-tint",
          )}
        >
          <Icon aria-hidden className="size-[21px]" strokeWidth={active ? 2.1 : 1.8} />
          <CountBadge
            promise={badge}
            className="absolute -top-1 right-1 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-bold text-accent-ink"
          />
        </span>
        {item.label}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 grid h-[72px] grid-cols-5 items-center border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {tab(first)}
      {tab(second)}
      <Link
        href={ADD_PRODUCT_HREF}
        aria-label="Ajouter un produit"
        className="pressable flex size-[52px] items-center justify-center justify-self-center rounded-2xl bg-accent text-accent-ink hover:bg-[#05c493] active:[&_svg]:rotate-90 [&_svg]:transition-transform [&_svg]:duration-300"
      >
        <Plus aria-hidden className="size-6" strokeWidth={2.5} />
      </Link>
      {tab(third)}
      {tab(fourth)}
    </nav>
  );
}
