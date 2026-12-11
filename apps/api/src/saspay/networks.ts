/**
 * Réseaux Mobile Money acceptés par SasPay, par pays (codes exacts de l'API).
 * Source : docs.saspay.me/api-reference/reference/formats (réseaux inactifs retirés).
 * À garder aligné avec apps/web/src/lib/payment-networks.ts.
 */
export const NETWORKS_BY_COUNTRY: Record<string, { dial: string; networks: string[] }> = {
  BJ: { dial: '229', networks: ['mtn_bj', 'moov_bj', 'celtiis_bj'] },
  CI: { dial: '225', networks: ['orange_ci', 'mtn_ci', 'moov_ci', 'wave_ci'] },
  SN: { dial: '221', networks: ['orange_sn', 'wave_sn', 'freemoney_sn', 'wizall_sn'] },
  TG: { dial: '228', networks: ['togocel', 'moov_tg'] },
  BF: { dial: '226', networks: ['orange_bf', 'moov_bf'] },
  // Mali : Orange seulement, encaissé par Money Fusion (SasPay n'a pas de route).
  ML: { dial: '223', networks: ['orange_ml'] },
  NE: { dial: '227', networks: ['airtel_ne'] },
  CM: { dial: '237', networks: ['mtn_cm', 'orange_cm'] },
  GN: { dial: '224', networks: ['mtn_gn', 'orange_gn'] },
  GA: { dial: '241', networks: ['airtel_ga', 'moov_ga'] },
  CG: { dial: '242', networks: ['mtn_cg', 'airtel_cg'] },
  CD: { dial: '243', networks: ['vodacom_cd', 'orange_cd', 'airtel_cd'] },
};

/** Carte bancaire (Visa, Mastercard) : page sécurisée SasPay, retour sur notre site. */
export const CARD_NETWORK = 'card';

/** Réseaux qui demandent un code USSD généré par l'acheteur AVANT le paiement. */
export const PREPAY_OTP_NETWORKS = new Set(['orange_ci', 'orange_bf']);

export function isKnownNetwork(country: string, network: string): boolean {
  if (network === CARD_NETWORK) return true;
  return NETWORKS_BY_COUNTRY[country]?.networks.includes(network) ?? false;
}

/** Pays dont le 0 initial se retire en international, avec le nombre de chiffres locaux attendus. */
const TRUNK_ZERO: Record<string, number> = { CD: 9 };

/** Numéro au format international « +229… ». Un numéro local garde son 0 initial (Bénin : 01…). */
export function toInternational(country: string, raw: string): string | null {
  const dial = NETWORKS_BY_COUNTRY[country]?.dial;
  let digits = raw.replace(/[^\d+]/g, '');
  // Bénin : numéros passés à 10 chiffres (préfixe 01). L'ancien format à 8 chiffres reste très tapé.
  if (country === 'BJ' && /^\d{8}$/.test(digits)) digits = `01${digits}`;
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (dial && !digits.startsWith(dial)) digits = dial + digits;
  // Pays où le 0 initial n'est qu'un préfixe d'appel national (RDC : 0 81… → +243 81…).
  if (TRUNK_ZERO[country] && digits.startsWith(`${dial}0`) && digits.length === dial!.length + 1 + TRUNK_ZERO[country]) {
    digits = dial + digits.slice(dial!.length + 1);
  }
  if (!/^\d{8,15}$/.test(digits)) return null;
  return `+${digits}`;
}

/** Numéro local (sans indicatif) à partir du format international : « +224664… » → « 664… ». */
export function toLocal(country: string, international: string): string {
  const dial = NETWORKS_BY_COUNTRY[country]?.dial ?? '';
  const digits = international.replace(/\D/g, '');
  return dial && digits.startsWith(dial) ? digits.slice(dial.length) : digits;
}
