import { cn } from "@/lib/cn";

/*
 * Symbole Boutiko, tracé d'après le logo officiel (public/brand/logo-mark.png).
 * Dessiné dans la page : aucune image à télécharger, net à toutes les tailles.
 */

/** Contour du sac, anse comprise. Sert aussi de filigrane. */
const BAG =
  "M143.6 130.3C144.2 114.8 142.6 98.9 146.5 83.7C149.7 71.2 155.5 59.5 162.7 48.8C171.3 35.9 182.3 24.2 195.7 16.1C251.1 -17.6 330.4 3.1 355.7 64.7C365.1 87.5 361.5 106.8 363.5 130C388.6 130.3 419.4 125.9 435.1 150.5C438.1 155.2 441.1 161.8 441.1 167.6C441 174.1 436.4 188.7 434.9 195.8C428.6 224.7 424.1 254.1 419.4 283.4C414.3 314.9 409.6 346.6 405.6 378.3C403.4 395.7 401.2 413.1 399 430.4C397.8 439.2 397.3 448.1 395.6 456.7C393.7 466.2 390.2 475.5 385.1 483.7C377.6 495.7 365.5 505.7 351.9 509.7C347.3 511 342.5 511.7 337.8 511.9C316.7 512.9 295.2 512 274.1 512C234.7 511.9 195.3 511.9 155.9 511.9C136 511.9 116.2 511.9 96.4 512C83.2 512 69.1 513.3 56 510.8C42.9 508.2 30.2 500.6 21.5 490.4C2.4 468.1 5.1 449 10.3 422.4C12.6 410.6 14.9 398.8 17.2 386.9C26.7 338.3 36.5 289.8 45.9 241.1C49 225.4 52 209.7 55.2 193.9C57 184.9 58 175.6 61.3 167C65.3 156.6 72.5 146.9 81.7 140.5C100.9 127.1 121.6 131.4 143.6 130.3zM318.6 129.6C318.7 115.9 320.2 101.2 315.9 88C312.9 78.3 306.9 69.4 299.8 62.2C291.4 53.6 280.5 46.4 268.6 43.8C234.9 36.5 196.7 59.1 189.5 93.5C187 105.1 187.6 118.2 188.3 129.9C213.1 130.8 238.2 130.1 263.1 130.1C281.4 130 300.6 131.2 318.6 129.6z";
/** Le « b » blanc et son creux. */
const LETTER =
  "M187.7 270.4C186.5 255.3 187.3 239.3 187.3 224C187.3 201.6 189 175 160.8 169.4C149.1 167.1 133 168.4 120.9 168.6C120.1 182.2 120.7 196.2 120.7 209.9C120.7 235.4 120.7 260.9 120.7 286.4C120.7 303.8 120.7 321.2 120.7 338.5C120.7 351.4 120.1 364.4 122 377.1C124.1 391.5 129 405.5 136 418.2C156.1 454.6 195 475.1 236.1 475.4C248.8 475.5 261.6 474.9 274.1 472.3C393.8 446.5 389.2 274.9 276.5 251C243.2 244 215.2 252.1 187.7 270.4z";
const COUNTER =
  "M247.7 412.1C228.2 413.1 206.6 411.9 194.7 394.3C186.2 381.6 183.3 363.5 188.1 348.9C193.2 333.5 207.3 321.8 222 316.1C233 311.8 244.7 310.6 256.3 312.4C317.8 321.8 309.4 409 247.7 412.1z";
/** Soufflet du sac, à droite. */
const SIDE =
  "M377.6 511.9C394.9 502.3 405 493.6 412.8 474.5C421 454.5 421.1 432.1 423 410.8C424.3 395.3 425.6 379.8 427 364.2C430.6 323.7 434.9 283.3 439.6 243C441.7 225.2 443.5 207.2 446.8 189.7C450.9 204.2 453.5 219.5 456.9 234.4C465.2 271.3 473 308.4 481.5 345.3C486.1 365.3 490.6 385.4 495.7 405.3C499.9 422 506.5 439.9 505.9 457.4C505.4 472.8 498.4 487.8 486.6 497.8C479.3 504.1 470.4 508.8 460.9 510.7C448.8 513.2 435.9 512 423.6 512C408.2 512 392.9 512.2 377.6 511.9z";

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 512 512" width={size} height={size} className={cn("block shrink-0", className)}>
      <path fill="#0D6A6A" fillRule="evenodd" d={BAG} />
      <path fill="#fff" d={LETTER} />
      <path fill="#0D6A6A" d={COUNTER} />
      <path fill="#049A71" d={SIDE} />
    </svg>
  );
}

type LogoProps = {
  /** Taille du symbole en px (≥ 24 px selon la charte). */
  size?: number;
  /** Affiche le nom « Boutiko » à côté du symbole. */
  withWordmark?: boolean;
  /** Sur un fond de couleur : symbole dans un carré blanc, nom en blanc. */
  onBrand?: boolean;
  className?: string;
};

export function Logo({ size = 32, withWordmark = true, onBrand, className }: LogoProps) {
  return (
    <span
      role={withWordmark ? undefined : "img"}
      aria-label={withWordmark ? undefined : "Boutiko"}
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      {onBrand ? (
        <span className="flex shrink-0 items-center justify-center rounded-[14px] bg-white p-[7px]">
          <LogoMark size={size} />
        </span>
      ) : (
        <LogoMark size={size} />
      )}
      {withWordmark ? (
        <span
          className={cn("leading-none font-bold tracking-[-0.03em]", onBrand ? "text-white" : "text-ink")}
          style={{ fontSize: Math.round(size * 0.625) }}
        >
          Boutiko
        </span>
      ) : null}
    </span>
  );
}

/** Le sac en filigrane, un ton au-dessus de la marque. À poser dans un bloc `relative overflow-hidden`. */
export function BagWatermark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 512 512" className={cn("pointer-events-none absolute fill-brand-mark", className)}>
      <path fillRule="evenodd" d={BAG} />
    </svg>
  );
}
