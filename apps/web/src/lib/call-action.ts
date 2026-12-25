/** Refus renvoyé quand le serveur n'a pas pu répondre. */
type NoAnswer = { ok: false; error: string; field?: undefined };

/**
 * Attend la réponse d'une action du serveur. Réseau coupé, l'appel échoue au lieu de répondre :
 * on renvoie alors un refus comme un autre, et l'écran ne reste jamais bloqué sur « en cours ».
 */
export async function callAction<T>(answer: Promise<T>): Promise<T | NoAnswer> {
  try {
    return await answer;
  } catch {
    return { ok: false, error: "Une erreur est survenue. Vérifiez votre connexion puis réessayez." };
  }
}
