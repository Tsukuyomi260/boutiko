import Image from "next/image";
import { cn } from "@/lib/cn";
import logoMark from "../../../public/brand/logo-mark.png";

type LogoProps = {
  /** Taille du symbole en px (≥ 24 px selon la charte). */
  size?: number;
  /** Affiche le nom « Boutiko » à côté du symbole. */
  withWordmark?: boolean;
  className?: string;
};

export function Logo({ size = 30, withWordmark = true, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src={logoMark}
        alt={withWordmark ? "" : "Boutiko"}
        width={size}
        height={size}
        priority
        className="shrink-0"
      />
      {withWordmark ? (
        <span className="text-lg font-bold tracking-[-0.02em] text-ink">Boutiko</span>
      ) : null}
    </span>
  );
}
