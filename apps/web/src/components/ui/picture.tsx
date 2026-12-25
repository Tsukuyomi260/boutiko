import { pictureSources, type PictureWidth } from "@/lib/picture";

type PictureProps = {
  src: string;
  alt: string;
  widths: readonly PictureWidth[];
  /** Largeur à l'écran, quand plusieurs tailles sont proposées. */
  sizes?: string;
  /** Visible dès l'arrivée : chargée tout de suite. Sinon, quand on s'en approche. */
  eager?: boolean;
  /** Taille affichée en px (vignettes). */
  size?: number;
  className?: string;
};

/**
 * Image d'une boutique, en AVIF ou WebP à la bonne taille. Une image hébergée ailleurs, ou pas
 * encore envoyée (aperçu du vendeur), s'affiche telle quelle.
 */
export function Picture({ src, alt, widths, sizes, eager, size, className }: PictureProps) {
  return (
    <picture className="contents">
      {pictureSources(src, widths).map((s) => (
        <source key={s.type} type={s.type} srcSet={s.srcSet} sizes={sizes} />
      ))}
      <img src={src} alt={alt} width={size} height={size} loading={eager ? "eager" : "lazy"} decoding="async" className={className} style={size ? { width: size, height: size } : undefined} />
    </picture>
  );
}
