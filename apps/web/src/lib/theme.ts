/**
 * Couleurs de la boutique publique : bouton (accent) et fond.
 * Le texte reste sombre : le fond doit être clair, le bouton assez foncé pour du texte blanc.
 */

export const BG_PRESETS = [
  { value: "#FFFFFF", name: "Blanc" },
  { value: "#FBF8F3", name: "Crème" },
  { value: "#F6F6F7", name: "Gris perle" },
  { value: "#F0FAF6", name: "Menthe" },
  { value: "#F2F6FD", name: "Ciel" },
  { value: "#FDF2F4", name: "Rose poudré" },
  { value: "#FFF8E6", name: "Vanille" },
  { value: "#F5F2FC", name: "Lavande" },
] as const;

export const DEFAULT_BG = "#FFFFFF";

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Texte blanc lisible sur le bouton (contraste ≥ 3:1, texte gras de grande taille). */
export const buttonColorOk = (hex: string) => isHex(hex) && contrast(hex, "#FFFFFF") >= 3;

/** Fond assez clair pour le texte sombre de la boutique (contraste ≥ 10:1 avec l'encre). */
export const backgroundOk = (hex: string) => isHex(hex) && contrast(hex, "#171717") >= 10;
