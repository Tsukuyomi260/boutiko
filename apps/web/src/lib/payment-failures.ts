/** Motifs d'échec (codes posés par l'API, voir apps/api/src/saspay/failure.ts). */
export const FAILURE_LABELS: Record<string, string> = {
  insufficient_funds: "Solde insuffisant",
  cancelled: "Annulé par l'acheteur",
  timeout: "Pas de validation à temps",
  declined: "Refusé par l'opérateur ou la banque",
  invalid_number: "Numéro ou carte invalide",
  limit_exceeded: "Plafond dépassé",
  technical: "Erreur technique",
  unavailable: "Opérateur indisponible",
  otp_required: "Code Orange Money requis",
  otp_invalid: "Code Orange Money refusé",
  unknown: "Motif inconnu",
};

export const failureLabel = (code: string | null | undefined) => (code ? (FAILURE_LABELS[code] ?? FAILURE_LABELS.unknown) : null);

/** Ce que le vendeur peut faire, pour chaque motif. */
const FAILURE_TIPS: Record<string, string> = {
  insufficient_funds: "Proposez de réessayer après avoir rechargé le compte.",
  cancelled: "L'acheteur a refusé la demande reçue sur son téléphone.",
  timeout: "L'acheteur n'a pas confirmé à temps sur son téléphone\u00a0: proposez de réessayer.",
  declined: "Proposez un autre moyen de paiement.",
  invalid_number: "Demandez de vérifier le numéro saisi.",
  limit_exceeded: "Proposez de payer avec un autre compte, ou demain.",
  technical: "Souvent passager\u00a0: proposez de réessayer un peu plus tard.",
  unavailable: "Cet opérateur n'accepte pas encore les paiements\u00a0: proposez un autre moyen de paiement.",
  otp_required: "Orange Money demandait un code à saisir\u00a0: proposez de réessayer.",
  otp_invalid: "Orange Money n'a pas accepté le code saisi\u00a0: proposez de réessayer avec un nouveau code.",
  unknown: "L'opérateur n'a pas donné de raison.",
};

export const failureTip = (code: string) => FAILURE_TIPS[code] ?? FAILURE_TIPS.unknown;
