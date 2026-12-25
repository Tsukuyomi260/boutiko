"use client";

import { ArrowLeft, ArrowUpFromLine, House, LayoutGrid, Package, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabBar, TabLink } from "@/components/dashboard/mobile-nav";
import type { NavBadges, NavItem } from "@/components/dashboard/nav";
import { SideMenu } from "@/components/dashboard/sidebar";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

const HOME: NavItem = { href: "/admin", label: "Vue d'ensemble", icon: LayoutGrid };
const SECTIONS: NavItem[] = [
  { href: "/admin/retraits", label: "Retraits", icon: ArrowUpFromLine, badge: "payouts" },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: "/admin/boutiques", label: "Boutiques", icon: Store },
];

function AdminLogo() {
  return (
    <Link href={HOME.href} aria-label="Administration de Boutiko" className="flex items-center gap-2.5">
      <Logo />
      <Badge className="bg-dark text-white">Admin</Badge>
    </Link>
  );
}

/** Ordinateur : même menu latéral que l'espace vendeur. */
export function AdminSidebar({ badges }: { badges: NavBadges }) {
  return (
    <SideMenu
      groups={[{ label: "Administration", items: [HOME, ...SECTIONS] }]}
      home={<AdminLogo />}
      badges={badges}
      footer={
        <Link href="/dashboard" className="pressable flex h-11 items-center gap-3 rounded-[15px] px-3.5 text-[14.5px] font-semibold text-ink-soft hover:bg-tint-strong/60 hover:text-ink">
          <ArrowLeft aria-hidden className="size-5" strokeWidth={1.8} />
          Ma boutique
        </Link>
      }
    />
  );
}

/** Téléphone : le logo et le retour vers sa propre boutique. */
export function AdminHeader() {
  return (
    <header className="flex h-[62px] items-center justify-between gap-2 px-3.5 pt-3 pb-1 sm:px-6 lg:hidden">
      <span className="pl-1">
        <AdminLogo />
      </span>
      <Link href="/dashboard" className={buttonClasses({ variant: "secondary", size: "sm", className: "h-11 pl-3 max-[379px]:pr-3 max-[379px]:pl-2" })}>
        <ArrowLeft aria-hidden strokeWidth={2} />
        Ma boutique
      </Link>
    </header>
  );
}

/** Téléphone : les quatre pages, en bas de l'écran. */
export function AdminTabs({ badges }: { badges: NavBadges }) {
  const pathname = usePathname();
  return (
    <TabBar className="grid-cols-4">
      {[{ ...HOME, label: "Accueil", icon: House }, ...SECTIONS].map((item) => (
        <TabLink key={item.href} item={item} pathname={pathname} badges={badges} />
      ))}
    </TabBar>
  );
}
