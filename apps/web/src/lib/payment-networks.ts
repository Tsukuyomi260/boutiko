/**
 * Moyens de paiement proposés à l'acheteur, par pays (codes SasPay).
 * À garder aligné avec apps/api/src/saspay/networks.ts.
 */

/** brand : nom du fichier logo dans /public/payment-logos (sans extension). */
export type PayNetwork = { code: string; label: string; color: string; brand: string };

const BRANDS: Record<string, string> = {
  togocel: "mixx",
  mobi_cash_ml: "mobicash",
  freemoney_sn: "free",
  vodacom_cd: "mpesa",
};
const N = (code: string, label: string, color: string): PayNetwork => ({
  code,
  label,
  color,
  brand: BRANDS[code] ?? code.split("_")[0],
});

/** `phoneExample` : un numéro du pays, sans l'indicatif. Il montre le format et fixe le nombre de chiffres (voir lib/phone.ts). */
export const PAY_COUNTRIES: { code: string; name: string; dial: string; phoneExample: string; networks: PayNetwork[] }[] = [
  { code: "BJ", name: "Bénin", dial: "229", phoneExample: "01 97 00 00 00", networks: [N("mtn_bj", "MTN MoMo", "#FFCB05"), N("moov_bj", "Moov Money", "#0A62B0"), N("celtiis_bj", "Celtiis Cash", "#0B8E45")] },
  { code: "CI", name: "Côte d'Ivoire", dial: "225", phoneExample: "07 00 00 00 00", networks: [N("orange_ci", "Orange Money", "#FF7900"), N("mtn_ci", "MTN MoMo", "#FFCB05"), N("moov_ci", "Moov Money", "#0A62B0"), N("wave_ci", "Wave", "#1DC8F2")] },
  { code: "SN", name: "Sénégal", dial: "221", phoneExample: "77 000 00 00", networks: [N("orange_sn", "Orange Money", "#FF7900"), N("wave_sn", "Wave", "#1DC8F2"), N("freemoney_sn", "Free Money", "#CD1E25"), N("wizall_sn", "Wizall Money", "#5B2D8E")] },
  { code: "TG", name: "Togo", dial: "228", phoneExample: "90 00 00 00", networks: [N("togocel", "Mixx by Yas", "#FFD100"), N("moov_tg", "Moov Money", "#0A62B0")] },
  { code: "BF", name: "Burkina Faso", dial: "226", phoneExample: "70 00 00 00", networks: [N("orange_bf", "Orange Money", "#FF7900"), N("moov_bf", "Moov Money", "#0A62B0")] },
  // Mali : Orange Money, encaissé par Money Fusion (page de paiement sécurisée).
  // Prestataire choisi par réseau côté API : apps/api/src/payments/routing.ts (SASPAY_FIRST_NETWORKS).
  { code: "ML", name: "Mali", dial: "223", phoneExample: "70 00 00 00", networks: [N("orange_ml", "Orange Money", "#FF7900")] },
  { code: "NE", name: "Niger", dial: "227", phoneExample: "96 00 00 00", networks: [N("airtel_ne", "Airtel Money", "#E40000")] },
  { code: "CM", name: "Cameroun", dial: "237", phoneExample: "6 70 00 00 00", networks: [N("mtn_cm", "MTN MoMo", "#FFCB05"), N("orange_cm", "Orange Money", "#FF7900")] },
  { code: "GN", name: "Guinée", dial: "224", phoneExample: "620 00 00 00", networks: [N("orange_gn", "Orange Money", "#FF7900"), N("mtn_gn", "MTN MoMo", "#FFCB05")] },
  { code: "GA", name: "Gabon", dial: "241", phoneExample: "77 00 00 00", networks: [N("airtel_ga", "Airtel Money", "#E40000"), N("moov_ga", "Moov Money", "#0A62B0")] },
  { code: "CG", name: "Congo-Brazzaville", dial: "242", phoneExample: "06 600 00 00", networks: [N("mtn_cg", "MTN MoMo", "#FFCB05"), N("airtel_cg", "Airtel Money", "#E40000")] },
  { code: "CD", name: "Congo (RDC)", dial: "243", phoneExample: "810 000 000", networks: [N("vodacom_cd", "M-Pesa", "#E60000"), N("orange_cd", "Orange Money", "#FF7900"), N("airtel_cd", "Airtel Money", "#E40000")] },
];

export const CARD: PayNetwork = { code: "card", label: "Carte bancaire", color: "#171717", brand: "card" };
/** Carte bancaire proposée à l'acheteur. Désactivée : ni SasPay ni Money Fusion ne l'encaissent pour l'instant. */
export const CARD_ENABLED = false;

/**
 * Orange Money (Côte d'Ivoire, Burkina) : quand SasPay encaisse, l'acheteur crée d'abord un code
 * en composant ceci sur son téléphone (consignes de SasPay, décembre 2026).
 */
export const PREPAY_OTP: Record<string, (amount: number) => string> = {
  orange_ci: () => "Composez #144*82# puis tapez 2\u00a0: Orange vous donne un code. Ce n'est pas votre code secret.",
  orange_bf: (amount) => `Composez *144*4*6*${amount}#\u00a0: Orange vous donne un code. Ce n'est pas votre code secret.`,
};

export function payCountry(code: string | null | undefined) {
  return PAY_COUNTRIES.find((c) => c.code === code) ?? PAY_COUNTRIES[0];
}

/** Pays d'un réseau : « MTN MoMo » existe dans plusieurs pays, sous des codes différents. */
export const networkCountry = (code: string) => PAY_COUNTRIES.find((c) => c.networks.some((n) => n.code === code)) ?? null;

/** Réseau à partir de son code SasPay (« mtn_bj », « card »…). */
export function findNetwork(code: string | null | undefined): PayNetwork | null {
  if (!code) return null;
  if (code === CARD.code) return CARD;
  for (const c of PAY_COUNTRIES) {
    const n = c.networks.find((x) => x.code === code);
    if (n) return n;
  }
  return null;
}
