/** Animations proposées pour le bouton d'achat (colonne stores.buy_button_style). */
export const BUY_BUTTON_STYLES = [
  { value: "fleche", label: "Flèche", description: "La flèche avance, puis file au clic" },
  { value: "rotation", label: "Rotation", description: "La flèche pivote et fait un tour au clic" },
  { value: "pulsation", label: "Pulsation", description: "Un anneau s'échappe du bouton" },
  { value: "brillance", label: "Brillance", description: "Un reflet traverse le bouton" },
  { value: "rebond", label: "Rebond", description: "Un petit saut attire l'œil" },
  { value: "aucune", label: "Sobre", description: "Aucune animation" },
] as const;

export type BuyButtonStyle = (typeof BUY_BUTTON_STYLES)[number]["value"];
export const DEFAULT_BUY_BUTTON_STYLE: BuyButtonStyle = "fleche";

export function isBuyButtonStyle(v: unknown): v is BuyButtonStyle {
  return BUY_BUTTON_STYLES.some((s) => s.value === v);
}
