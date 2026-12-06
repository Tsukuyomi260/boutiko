import {
  ArrowUpFromLine,
  BarChart3,
  ExternalLink,
  House,
  LayoutGrid,
  Package,
  Paintbrush,
  Settings,
  ShoppingBag,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Redirige vers l'adresse publique de la boutique du vendeur. */
export const MY_STORE_HREF = "/dashboard/ma-boutique";

export type NavItem = { href: string; label: string; icon: LucideIcon; badgeKey?: "newOrders"; external?: boolean };
export type NavGroup = { label: string; items: NavItem[] };

/** Menu latéral (ordinateur). */
export const sidebarNav: NavGroup[] = [
  {
    label: "Menu",
    items: [
      { href: "/dashboard", label: "Vue d'ensemble", icon: LayoutGrid },
      { href: "/dashboard/commandes", label: "Commandes", icon: ShoppingBag, badgeKey: "newOrders" },
      { href: "/dashboard/produits", label: "Produits", icon: Package },
      { href: "/dashboard/clients", label: "Clients", icon: Users },
      { href: "/dashboard/statistiques", label: "Statistiques", icon: BarChart3 },
      { href: "/dashboard/codes-promo", label: "Codes promo", icon: Tag },
    ],
  },
  {
    label: "Argent",
    items: [
      { href: "/dashboard/portefeuille", label: "Portefeuille", icon: Wallet },
      { href: "/dashboard/retraits", label: "Retraits", icon: ArrowUpFromLine },
    ],
  },
  {
    label: "Boutique",
    items: [
      { href: "/dashboard/parametres/apparence", label: "Personnaliser", icon: Paintbrush },
      { href: "/dashboard/parametres", label: "Paramètres", icon: Settings },
      { href: MY_STORE_HREF, label: "Voir ma boutique", icon: ExternalLink, external: true },
    ],
  },
];

/** Barre du bas (téléphone) : 4 onglets + bouton central « Ajouter ». */
export const mobileTabs: NavItem[] = [
  { href: "/dashboard", label: "Accueil", icon: House },
  { href: "/dashboard/commandes", label: "Commandes", icon: ShoppingBag, badgeKey: "newOrders" },
  { href: "/dashboard/produits", label: "Produits", icon: Package },
  { href: "/dashboard/portefeuille", label: "Argent", icon: Wallet },
];

export const ADD_PRODUCT_HREF = "/dashboard/produits/nouveau";

export function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
