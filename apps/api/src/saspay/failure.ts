import { PREPAY_OTP_NETWORKS } from './networks.js';

/**
 * Motifs d'échec normalisés. SasPay renvoie un message libre (attempts[].error_message) :
 * on le classe pour l'acheteur, le vendeur et Meta (événement PaymentFailed).
 */
export const FAILURE_REASONS = {
  insufficient_funds: 'Solde insuffisant',
  cancelled: "Annulé par l'acheteur",
  timeout: 'Pas de validation à temps',
  declined: "Refusé par l'opérateur ou la banque",
  invalid_number: 'Numéro ou carte invalide',
  limit_exceeded: 'Plafond dépassé',
  technical: 'Erreur technique',
  unavailable: 'Opérateur indisponible',
  otp_required: 'Code Orange Money requis',
  otp_invalid: 'Code Orange Money refusé',
  unknown: 'Motif inconnu',
} as const;
export type FailureReason = keyof typeof FAILURE_REASONS;

/** Ce que l'acheteur lit, avec quoi faire. */
export const FAILURE_ADVICE: Record<FailureReason, string> = {
  insufficient_funds: 'Votre solde est insuffisant. Rechargez votre compte puis réessayez.',
  cancelled: 'Le paiement a été annulé. Vous pouvez réessayer quand vous voulez.',
  timeout: "Le paiement n'a pas été validé à temps sur votre téléphone. Réessayez et validez dès réception.",
  declined: "Votre opérateur ou votre banque a refusé le paiement. Réessayez ou choisissez un autre moyen.",
  invalid_number: 'Le numéro ou la carte semble incorrect. Vérifiez-le puis réessayez.',
  limit_exceeded: 'Vous avez atteint votre plafond de paiement. Essayez un autre moyen de paiement.',
  technical: "Un souci technique est survenu chez l'opérateur. Réessayez dans un instant.",
  unavailable: "Le paiement avec cet opérateur n'est pas disponible pour le moment. Essayez un autre opérateur, ou revenez plus tard.",
  otp_required:
    'Pour ce paiement, Orange Money demande un code temporaire : générez-le depuis le menu Orange Money de votre téléphone (paiement marchand), puis réessayez en le saisissant.',
  otp_invalid: 'Orange Money a refusé ce code. Demandez-en un nouveau, puis saisissez-le.',
  unknown: "Le paiement n'a pas abouti. Réessayez ou choisissez un autre moyen de paiement.",
};

const RULES: [RegExp, FailureReason][] = [
  [/insuffi|solde|balance|fund/i, 'insufficient_funds'],
  [/annul|cancel|abandon|rejet.*client|user.*reject/i, 'cancelled'],
  [/expir|timeout|time.?out|d[ée]lai|not.*confirm|non.*(valid|confirm)/i, 'timeout'],
  [/plafond|limit|seuil|maximum/i, 'limit_exceeded'],
  [/invalid|incorrect|inconnu|unknown.*(number|subscriber|msisdn)|num[ée]ro|msisdn|not.*registered/i, 'invalid_number'],
  [/refus|declin|denied|reject|blocked|bloqu/i, 'declined'],
  [/gateway|technique|technical|error|erreur|indisponible|unavailable|server/i, 'technical'],
];

export function classifyFailure(message: string | null | undefined): FailureReason {
  if (!message) return 'unknown';
  for (const [re, reason] of RULES) if (re.test(message)) return reason;
  return 'unknown';
}

/**
 * Motif d'un paiement refusé par SasPay. Payé avec un code créé avant (Orange Côte d'Ivoire, Burkina), l'acheteur
 * n'a rien à valider sur son téléphone : « non confirmée par le client » y veut dire que le code a été refusé.
 */
export function failureFor(network: string | null, message: string): FailureReason {
  const reason = classifyFailure(message);
  return reason === 'timeout' && network && PREPAY_OTP_NETWORKS.has(network) ? 'otp_invalid' : reason;
}

/** Refus avant même le paiement (erreur 4xx de SasPay) : le code d'abord, sinon le message. */
export function refusalReason(code: string | null, message: string): FailureReason {
  switch (code) {
    case 'invalid_customer':
      return 'invalid_number';
    case 'prepayment_otp_missing':
      return 'declined';
    // Ce réseau n'est pas encaissable : réessayer ne changerait rien, l'acheteur doit en choisir un autre.
    case 'no_route_available':
    case 'invalid_method':
    case 'missing_method':
    case 'no_exchange_rate':
      return 'unavailable';
    case 'unreachable':
      return 'technical';
    default:
      return classifyFailure(message);
  }
}
