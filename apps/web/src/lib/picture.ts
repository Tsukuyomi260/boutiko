/**
 * Images des boutiques en version légère : /i/750.avif/<boutique>/<fichier>.
 * Elles partent de la même adresse que la page (pas de nouvelle connexion à ouvrir),
 * réduites à la taille de l'écran, et le CDN les garde un an. Voir app/i/[size]/[...path]/route.ts.
 */

const BUCKET = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/public-assets/`;
/** « <boutique>/logo-<uuid>.webp » : rien d'autre ne passe. */
const PATH_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/[\w-]+)*\/[\w-]+\.(?:webp|jpe?g|png)$/i;

/** 120 et 240 : logos et vignettes · 480 et 750 : téléphone · 800 : aperçu des liens · 1080 : ordinateur. */
export const PICTURE_WIDTHS = [120, 240, 480, 750, 800, 1080] as const;
export type PictureWidth = (typeof PICTURE_WIDTHS)[number];
export type PictureFormat = "avif" | "webp" | "jpg";

/** Formats proposés au navigateur, du plus léger au plus répandu. */
const FORMATS = ["avif", "webp"] as const;

/** Adresse d'origine d'un fichier de notre espace public, ou null si le chemin n'est pas valable. */
export const originalUrl = (path: string) => (PATH_RE.test(path) ? BUCKET + path : null);

/** Chemin d'une image dans notre espace public ; null pour une image hébergée ailleurs ou pas encore envoyée. */
export function picturePath(url: string): string | null {
  const path = url.startsWith(BUCKET) ? url.slice(BUCKET.length) : "";
  return PATH_RE.test(path) ? path : null;
}

export const pictureUrl = (path: string, width: PictureWidth, format: PictureFormat) => `/i/${width}.${format}/${path}`;

/** Balises `<source>` d'une image ; aucune si elle n'est pas chez nous. */
export function pictureSources(url: string, widths: readonly PictureWidth[]) {
  const path = picturePath(url);
  if (!path) return [];
  return FORMATS.map((format) => ({
    type: `image/${format}`,
    srcSet: widths.length === 1 ? pictureUrl(path, widths[0], format) : widths.map((w) => `${pictureUrl(path, w, format)} ${w}w`).join(", "),
  }));
}

/*
 * Tailles à l'écran. Un téléphone à trois points par pixel reçoit l'image de 750 px, pas celle de
 * 1080 : l'œil ne voit pas la différence, le réseau si (60 Ko au lieu de 95).
 */
export const COVER_SIZES = "(min-width: 1024px) 660px, (min-resolution: 2.5dppx) 64vw, 100vw";
export const CONTENT_SIZES = "(min-width: 1024px) 640px, (min-resolution: 2.5dppx) 60vw, 92vw";
export const LARGE_WIDTHS = [480, 750, 1080] as const;
