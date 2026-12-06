"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { isActive, sidebarNav } from "./nav";

type SidebarProps = {
  /** Carte de la boutique, rendue côté serveur. */
  storeCard: ReactNode;
  badges: { newOrders: number };
  /** Bas du menu (compte connecté), rendu côté serveur. */
  footer?: ReactNode;
};

/** Menu latéral, visible à partir des écrans larges (lg). */
export function Sidebar({ storeCard, badges, footer }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-sidebar px-3.5 py-5 lg:flex">
      <Link href="/dashboard" className="px-2">
        <Logo />
      </Link>

      {storeCard}

      {sidebarNav.map((group) => (
        <nav key={group.label} aria-label={group.label} className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1.5 text-xs font-medium text-ink-muted">{group.label}</span>
          {group.items.map((item) => {
            const active = isActive(pathname, item.href);
            const badge = item.badgeKey ? badges[item.badgeKey] : 0;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                target={item.external ? "_blank" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2.5 rounded-[8px] px-2.5 text-sm transition-colors",
                  active ? "bg-[#ececee] font-semibold text-ink" : "font-medium text-ink-soft hover:bg-subtle hover:text-ink",
                )}
              >
                <Icon aria-hidden className={cn("size-[18px]", active && "text-brand")} strokeWidth={1.8} />
                {item.label}
                {badge > 0 ? (
                  <span className="ml-auto rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">{badge}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      ))}

      {footer ? <div className="mt-auto">{footer}</div> : null}
    </aside>
  );
}
