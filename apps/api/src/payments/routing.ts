import type { FailureReason } from '../saspay/failure.js';
import type { MoneyFusionStatus } from '../moneyfusion/moneyfusion.client.js';
import type { SaspayStatus } from '../saspay/saspay.client.js';

/*
 * Choix du prestataire de paiement, réseau par réseau. SasPay passe en premier là où
 * ses paiements aboutissaient déjà (validation directe sur le téléphone, sans quitter
 * la boutique) ; Money Fusion partout ailleurs. Chacun sert de secours à l'autre.
 */

export type Provider = 'moneyfusion' | 'saspay';

/** « auto » : prestataire choisi par réseau. Sinon, prestataire forcé partout (interrupteur d'urgence). */
export type PaymentPrimary = 'auto' | Provider;

/**
 * Réseaux où SasPay passe en premier : ceux où ses paiements aboutissaient réellement
 * (historique au 2026-12-12). Bénin MTN 4 payés, Burkina Moov 2/2, Côte d'Ivoire Wave 4/4,
 * Sénégal Orange 2/2, Cameroun Orange 3/4 et MTN 1 payé, Gabon Airtel 3/4,
 * Congo-B MTN 1/1 et Airtel 1/1, RDC Airtel 4 payés et M-Pesa 1 payé.
 * Orange RDC (0/3) suit le pays : Money Fusion facture la RDC en USD arrondi à la hausse.
 * Les autres réseaux (Guinée, Mali, Wave Sénégal, Orange CI/BF à code préalable, réseaux
 * jamais essayés chez SasPay) passent d'abord par Money Fusion.
 */
export const SASPAY_FIRST_NETWORKS = new Set([
  'mtn_bj',
  'moov_bf',
  'wave_ci',
  'orange_sn',
  'orange_cm',
  'mtn_cm',
  'airtel_ga',
  'mtn_cg',
  'airtel_cg',
  'airtel_cd',
  'vodacom_cd',
  'orange_cd',
]);

/** Montants acceptés par Money Fusion : F CFA uniquement. */
export const MONEYFUSION_CURRENCIES = new Set(['XOF', 'XAF']);

/** Réseaux absents de Money Fusion (grille des frais vérifiée le 2026-12-11) : SasPay seulement. */
export const SASPAY_ONLY_NETWORKS = new Set(['wizall_sn', 'airtel_cg', 'card']);

/**
 * Ordre dans lequel essayer les prestataires pour ce paiement.
 * Vide : aucun prestataire ne peut l'encaisser.
 */
export function providerOrder(o: {
  network: string;
  currency: string;
  primary: PaymentPrimary;
  moneyFusionUsable: boolean;
  saspayConfigured: boolean;
}): Provider[] {
  const mf = o.moneyFusionUsable && MONEYFUSION_CURRENCIES.has(o.currency) && !SASPAY_ONLY_NETWORKS.has(o.network);
  const first = o.primary === 'auto' ? (SASPAY_FIRST_NETWORKS.has(o.network) ? 'saspay' : 'moneyfusion') : o.primary;
  const order: Provider[] = first === 'saspay' ? ['saspay', 'moneyfusion'] : ['moneyfusion', 'saspay'];
  return order.filter((p) => (p === 'moneyfusion' ? mf : o.saspayConfigured));
}

/** Un paiement Money Fusion non conclu après ce délai est déclaré échoué (un paiement tardif reste accepté). */
export const MONEYFUSION_EXPIRE_MS = 30 * 60_000;

/**
 * Statut Money Fusion → statut Boutiko. Money Fusion laisse un paiement abandonné
 * « pending » indéfiniment : au-delà du délai, c'est un échec « pas de validation à temps ».
 */
export function moneyFusionOutcome(
  status: MoneyFusionStatus,
  createdAt: string,
  now: number,
): { status: SaspayStatus; reason?: FailureReason } {
  if (status === 'SUCCESS') return { status: 'SUCCESS' };
  if (status === 'FAILED') return { status: 'FAILED', reason: 'unknown' };
  if (now - Date.parse(createdAt) > MONEYFUSION_EXPIRE_MS) return { status: 'FAILED', reason: 'timeout' };
  return { status: 'PENDING' };
}

/**
 * Disjoncteur : après `threshold` échecs consécutifs, Money Fusion est considéré en panne
 * pendant `cooldownMs` (les paiements partent directement chez SasPay, sans attendre).
 * Ensuite, le prochain paiement réessaie Money Fusion.
 */
export class CircuitBreaker {
  private failures = 0;
  private openedAt: number | null = null;

  constructor(
    private readonly threshold = 3,
    private readonly cooldownMs = 5 * 60_000,
  ) {}

  /** Vrai tant que le prestataire est considéré en panne. */
  isOpen(now = Date.now()): boolean {
    return this.openedAt != null && now - this.openedAt < this.cooldownMs;
  }

  /** Renvoie « recovered » si le prestataire était en panne et répond de nouveau. */
  recordSuccess(): 'recovered' | null {
    const wasDown = this.openedAt != null;
    this.failures = 0;
    this.openedAt = null;
    return wasDown ? 'recovered' : null;
  }

  /** Renvoie « opened » au moment où le prestataire passe en panne. */
  recordFailure(now = Date.now()): 'opened' | null {
    this.failures++;
    if (this.failures < this.threshold) return null;
    const alreadyOpen = this.openedAt != null;
    this.openedAt = now;
    return alreadyOpen ? null : 'opened';
  }
}
