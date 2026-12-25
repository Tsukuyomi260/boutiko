/**
 * Teinte profonde tirée d'une couverture : elle habille l'en-tête de la page de vente
 * (texte blanc par-dessus). Calcul pur, le même sur le serveur et dans l'aperçu du vendeur.
 */

/** Nombre de pixels de côté à fournir : une vignette suffit pour trouver la couleur dominante. */
export const TONE_SIZE = 40;
const BINS = 36;

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toHex = (v: number) => {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255)
    .toString(16)
    .padStart(2, "0");
};

function toOklch(red: number, green: number, blue: number) {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, b2), h: (Math.atan2(b2, a) * 180) / Math.PI };
}

function fromOklch(l: number, c: number, h: number) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return `#${toHex(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3)}${toHex(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3)}${toHex(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3)}`;
}

/** Pixels RVB ou RVBA d'une vignette (voir TONE_SIZE) → « #14243f ». */
export function toneOf(pixels: ArrayLike<number>, channels: 3 | 4): string {
  const weight = new Array<number>(BINS).fill(0);
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const { l, c, h } = toOklch(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (c < 0.035) continue;
    const hue = (h + 360) % 360;
    // Assombris, l'orange et le jaune tournent au marron : on préfère la couleur suivante s'il y en a une.
    const muddy = hue > 35 && hue < 115 ? 0.35 : 1;
    weight[Math.floor((hue / 360) * BINS) % BINS] += c * (l > 0.9 ? 0.4 : 1) * muddy;
  }
  const smooth = weight.map((w, i) => w + 0.6 * (weight[(i + BINS - 1) % BINS] + weight[(i + 1) % BINS]));
  const best = smooth.indexOf(Math.max(...smooth));
  const colored = weight.reduce((sum, w) => sum + w, 0) > (pixels.length / channels) * 0.005;
  return colored ? fromOklch(0.25, 0.062, ((best + 0.5) / BINS) * 360) : fromOklch(0.24, 0.004, 0);
}
