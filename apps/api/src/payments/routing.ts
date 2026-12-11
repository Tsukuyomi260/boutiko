import type { FailureReason } from '../saspay/failure.js';
import type { MoneyFusionStatus } from '../moneyfusion/moneyfusion.client.js';
import type { SaspayStatus } from '../saspay/saspay.client.js';

/*
 * Choix du prestataire de paiement. Money Fusion est le prestataire principal ;
 * SasPay reste « en veille » et ne sert que si Money Fusion est en panne, ou pour
 * les réseaux que Money Fusion n'encaisse pas.
 */

export type Provider = 'moneyfusion' | 'saspay';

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
  primary: Provider;
  moneyFusionUsable: boolean;
  saspayConfigured: boolean;
}): Provider[] {
  const mf = o.moneyFusionUsable && MONEYFUSION_CURRENCIES.has(o.currency) && !SASPAY_ONLY_NETWORKS.has(o.network);
  const order: Provider[] = o.primary === 'saspay' ? ['saspay', 'moneyfusion'] : ['moneyfusion', 'saspay'];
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
