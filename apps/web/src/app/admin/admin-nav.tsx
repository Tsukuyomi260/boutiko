"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/admin", label: "Vue d'ensemble" },
  { href: "/admin/retraits", label: "Retraits" },
  { href: "/admin/produits", label: "Produits" },
  { href: "/admin/boutiques", label: "Boutiques" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="-mb-px flex gap-5 overflow-x-auto">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex h-11 shrink-0 items-center border-b-2 text-sm font-semibold", active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
