"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { isActive, sidebarNav } from "./nav";

type SidebarProps = {
  store: { name: string; initials: string; url: string };
  badges: { newOrders: number };
  /** Bas du menu (compte connecté), rendu côté serveur. */
  footer?: ReactNode;
};

/** Menu latéral, visible à partir des écrans larges (lg). */
export function Sidebar({ store, badges, footer }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-sidebar px-3.5 py-5 lg:flex">
      <Link href="/dashboard" className="px-2">
        <Logo />
      </Link>

      <Link
        href="/dashboard/personnaliser"
        className="flex items-center gap-2.5 rounded-field border border-line-strong bg-white p-2.5 transition-colors hover:border-[#c9c9cd]"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-ink text-xs font-bold text-white">
          {store.initials}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-semibold">{store.name}</span>
          <span className="truncate text-xs text-ink-muted">{store.url}</span>
        </span>
      </Link>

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
