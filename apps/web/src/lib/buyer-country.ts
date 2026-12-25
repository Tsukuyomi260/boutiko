import { PAY_COUNTRIES } from "@/lib/payment-networks";

/** Pays de la connexion de l'acheteur, posé par proxy.ts. */
export const COUNTRY_COOKIE = "boutiko_pays";

/** Pays où Boutiko encaisse, lu dans le cookie ; null ailleurs, ou si on ne le connaît pas. */
export function buyerCountry(): string | null {
  const code = document.cookie.match(new RegExp(`(?:^|; )${COUNTRY_COOKIE}=([A-Z]{2})`))?.[1];
  return PAY_COUNTRIES.some((c) => c.code === code) ? code! : null;
}
