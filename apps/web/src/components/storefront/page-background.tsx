import { backgroundOk } from "@/lib/theme";

/**
 * Fond propre à une page de la boutique (produit, paiement) : remplace le fond de la boutique
 * sur toute la page, en-tête et pied de page compris. Couleur validée (hex clair) avant usage.
 */
export function PageBackground({ color }: { color: string | null }) {
  if (!color || !backgroundOk(color)) return null;
  return <style>{`[data-sf-shell]{--sf-bg:${color}}`}</style>;
}
