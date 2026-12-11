/** Motifs d'échec (codes posés par l'API, voir apps/api/src/saspay/failure.ts). */
export const FAILURE_LABELS: Record<string, string> = {
  insufficient_funds: "Solde insuffisant",
  cancelled: "Annulé par l'acheteur",
  timeout: "Pas de validation à temps",
  declined: "Refusé par l'opérateur ou la banque",
  invalid_number: "Numéro ou carte invalide",
  limit_exceeded: "Plafond dépassé",
  technical: "Erreur technique",
  otp_required: "Code Orange Money requis",
  unknown: "Motif inconnu",
};

export const failureLabel = (code: string | null | undefined) => (code ? (FAILURE_LABELS[code] ?? FAILURE_LABELS.unknown) : null);
