import {
  ArrowUpFromLine,
  BarChart3,
  House,
  LayoutGrid,
  Package,
  Paintbrush,
  ShoppingBag,
  SlidersVertical,
  Star,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Redirige vers l'adresse publique de la boutique du vendeur. */
export const MY_STORE_HREF = "/dashboard/ma-boutique";

/** Compteurs chargés en différé, posés sur un onglet. */
export type NavBadges = { newOrders?: Promise<number>; payouts?: Promise<number> };
export type NavItem = { href: string; label: string; icon: LucideIcon; badge?: keyof NavBadges; /** Autres pages rattachées à cet onglet. */ also?: string[] };
export type NavGroup = { label: string; items: NavItem[] };

/** Toutes les sections : menu latéral (ordinateur) et panneau « Menu » (téléphone). */
export const navGroups: NavGroup[] = [
  {
    label: "Menu",
    items: [
      { href: "/dashboard", label: "Vue d'ensemble", icon: LayoutGrid },
      { href: "/dashboard/commandes", label: "Commandes", icon: ShoppingBag, badge: "newOrders" },
      { href: "/dashboard/produits", label: "Produits", icon: Package },
      { href: "/dashboard/clients", label: "Clients", icon: Users },
      { href: "/dashboard/avis", label: "Avis", icon: Star },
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
      { href: "/dashboard/parametres", label: "Paramètres", icon: SlidersVertical },
    ],
  },
];

/** Barre du bas (téléphone) : 4 onglets + bouton central « Ajouter ». */
export const mobileTabs: NavItem[] = [
  { href: "/dashboard", label: "Accueil", icon: House },
  { href: "/dashboard/commandes", label: "Commandes", icon: ShoppingBag, badge: "newOrders" },
  { href: "/dashboard/produits", label: "Produits", icon: Package },
  { href: "/dashboard/portefeuille", label: "Argent", icon: Wallet, also: ["/dashboard/retraits"] },
];

export const ADD_PRODUCT_HREF = "/dashboard/produits/nouveau";

const ALL_HREFS = navGroups.flatMap((g) => g.items.map((i) => i.href));

/** Accueil de chaque espace : actif seulement sur sa propre page. */
const HOMES = ["/dashboard", "/admin"];

/** Section en cours. Si deux adresses conviennent (Paramètres et Personnaliser), la plus précise l'emporte. */
export function isActive(pathname: string, href: string) {
  if (HOMES.includes(href)) return pathname === href;
  const matches = (h: string) => pathname === h || pathname.startsWith(`${h}/`);
  return matches(href) && !ALL_HREFS.some((h) => h.length > href.length && h.startsWith(`${href}/`) && matches(h));
}
