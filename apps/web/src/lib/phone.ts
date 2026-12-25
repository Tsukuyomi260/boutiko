import { payCountry } from "@/lib/payment-networks";

const NBSP = "\u00a0";

/** « 0197000000 » → « 01 97 00 00 00 », « 771234567 » → « 771 23 45 67 ». */
export function groupDigits(digits: string): string {
  const first = digits.length % 2 ? 3 : 2;
  return [digits.slice(0, first), ...(digits.slice(first).match(/\d{2}/g) ?? [])].join(NBSP);
}

/** Sépare l'indicatif : « +2290197000000 » → « 0197000000 ». */
export function withoutDial(phone: string, country: string | null | undefined): string {
  const digits = phone.replace(/\D/g, "");
  const { dial } = payCountry(country);
  return digits.startsWith(dial) ? digits.slice(dial.length) : digits;
}

/** Nombre de chiffres d'un numéro du pays, sans l'indicatif. */
const digitsIn = (country: string) => payCountry(country).phoneExample.replace(/\D/g, "").length;

/** Gabon, depuis juillet 2019 : 02 → 062, 04 → 074, 05 → 065, 06 → 066, 07 → 077. */
const GABON_2019: Record<string, string> = { 2: "62", 4: "74", 5: "65", 6: "66", 7: "77" };

/**
 * Numéro saisi → chiffres sans l'indicatif, ou null s'il n'a pas le bon nombre de chiffres.
 * Accepte « +229… », « 00229… », le 0 national (RDC, Gabon) et les anciens formats du Bénin et du Gabon.
 * Mêmes règles que `toInternational` côté API (apps/api/src/saspay/networks.ts).
 */
export function localPhone(input: string, country: string): string | null {
  const { code, dial } = payCountry(country);
  const expected = digitsIn(code);
  let digits = input.replace(/\D/g, "");
  if (digits.length > 10) digits = digits.replace(new RegExp(`^(00)?${dial}`), "");
  if (code === "BJ" && digits.length === 8) digits = `01${digits}`;
  if (code === "GA" && /^0[24567]\d{6}$/.test(digits)) digits = GABON_2019[digits[1]] + digits.slice(2);
  if ((code === "CD" || code === "GA") && digits.length === expected + 1) digits = digits.replace(/^0/, "");
  return digits.length === expected ? digits : null;
}

/** Quand `localPhone` refuse : « Il faut 10 chiffres, comme 01 97 00 00 00. » */
export const phoneHelp = (country: string) => `Il faut ${digitsIn(country)} chiffres, comme ${payCountry(country).phoneExample.replaceAll(" ", NBSP)}.`;

/** « 0197000000 » au Bénin → « +229 01 97 00 00 00 » */
export const withDial = (digits: string, country: string) => `+${payCountry(country).dial}${NBSP}${groupDigits(digits)}`;
