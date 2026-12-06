import type { OrderStatus } from "@/components/ui/badge";

/**
 * Données de démonstration du tableau de bord.
 * Montants en unités minimales (XOF : 1 = 1 F CFA).
 * À remplacer par les appels à l'API quand elle sera prête.
 */

export const store = {
  name: "Studio Awa",
  initials: "SA",
  url: "studio-awa.boutiko.org",
  ownerFirstName: "Awa",
  currency: "XOF",
};

export const stats = {
  revenue30d: 482_500,
  revenueTrend: 0.18,
  revenueDelta: 73_500,
  sales30d: 64,
  salesTrend: 0.12,
  visitors30d: 1_920,
  visitorsTrend: -0.04,
  availableBalance: 215_000,
  newOrders: 3,
};

export const last7Days = [
  { day: "Ven", value: 15_000, label: "15 000 F, 2 ventes" },
  { day: "Sam", value: 37_500, label: "37 500 F, 5 ventes" },
  { day: "Dim", value: 22_500, label: "22 500 F, 3 ventes" },
  { day: "Lun", value: 7_500, label: "7 500 F, 1 vente" },
  { day: "Mar", value: 40_000, label: "40 000 F, 4 ventes" },
  { day: "Mer", value: 25_000, label: "25 000 F, 3 ventes" },
  { day: "Jeu", value: 32_500, label: "32 500 F, 5 ventes" },
];

export const sales7dTotal = last7Days.reduce((sum, d) => sum + d.value, 0);
export const sales7dCount = 23;

export const revenueSeries = [
  8, 9, 12, 11, 9, 10, 14, 13, 15, 12, 11, 16, 18, 17, 15, 19, 21, 18, 17, 22, 24, 21, 20, 23, 26, 24, 27, 29, 28, 31,
];
export const visitorsSeries = [
  40, 44, 39, 47, 52, 48, 50, 58, 55, 53, 60, 64, 59, 57, 66, 70, 62, 65, 72, 68, 74, 78, 71, 69, 80, 84, 79, 82, 88, 86,
];

export type RecentOrder = {
  number: number;
  product: string;
  customer: string;
  initials: string;
  method: string;
  amount: number;
  status: OrderStatus;
  when: string;
};

export const recentOrders: RecentOrder[] = [
  { number: 1042, product: "Guide Instagram", customer: "Koffi A.", initials: "KA", method: "MTN MoMo", amount: 7_500, status: "paid", when: "Il y a 12 min" },
  { number: 1041, product: "Coaching 1 h", customer: "Mariam D.", initials: "MD", method: "Wave", amount: 25_000, status: "pending", when: "Il y a 1 h" },
  { number: 1040, product: "Formation Canva", customer: "Serge K.", initials: "SK", method: "Carte", amount: 15_000, status: "paid", when: "Hier" },
  { number: 1039, product: "Guide Instagram", customer: "Aïcha B.", initials: "AB", method: "Orange Money", amount: 7_500, status: "failed", when: "Hier" },
];

export const topProduct = { name: "Guide Instagram", sales: 38 };
