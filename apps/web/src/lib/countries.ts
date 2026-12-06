/** Pays proposés à la création de boutique, avec leur devise (table public.currencies). */
export type Country = { code: string; name: string; currency: string };

export const COUNTRIES: Country[] = [
  { code: "BJ", name: "Bénin", currency: "XOF" },
  { code: "BF", name: "Burkina Faso", currency: "XOF" },
  { code: "CM", name: "Cameroun", currency: "XAF" },
  { code: "CF", name: "Centrafrique", currency: "XAF" },
  { code: "CG", name: "Congo-Brazzaville", currency: "XAF" },
  { code: "CD", name: "Congo (RDC)", currency: "CDF" },
  { code: "CI", name: "Côte d'Ivoire", currency: "XOF" },
  { code: "GA", name: "Gabon", currency: "XAF" },
  { code: "GN", name: "Guinée", currency: "GNF" },
  { code: "GW", name: "Guinée-Bissau", currency: "XOF" },
  { code: "GQ", name: "Guinée équatoriale", currency: "XAF" },
  { code: "ML", name: "Mali", currency: "XOF" },
  { code: "NE", name: "Niger", currency: "XOF" },
  { code: "SN", name: "Sénégal", currency: "XOF" },
  { code: "TD", name: "Tchad", currency: "XAF" },
  { code: "TG", name: "Togo", currency: "XOF" },
];

export const DEFAULT_COUNTRY = "BJ";

export function findCountry(code: string | null | undefined): Country | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

/** Couleurs proposées pour la boutique. Toutes lisibles avec du texte blanc (contraste ≥ 4,5:1). */
export const STORE_COLORS = [
  { value: "#048263", name: "Vert" },
  { value: "#0D6A6A", name: "Sarcelle" },
  { value: "#1D4ED8", name: "Bleu" },
  { value: "#6D28D9", name: "Violet" },
  { value: "#BE185D", name: "Rose" },
  { value: "#C2410C", name: "Orange" },
  { value: "#B91C1C", name: "Rouge" },
  { value: "#171717", name: "Noir" },
] as const;

export const DEFAULT_STORE_COLOR = STORE_COLORS[0].value;

/** Longueur max de la présentation courte saisie à la création. */
export const STORE_DESCRIPTION_MAX = 300;

/** Libellé de la devise pour l'aide « Vos prix seront en … ». */
export const CURRENCY_LABEL: Record<string, string> = {
  XOF: "francs CFA (XOF)",
  XAF: "francs CFA (XAF)",
  GNF: "francs guinéens (GNF)",
  CDF: "francs congolais (CDF)",
};
