import { cn } from "@/lib/cn";
import { initials } from "@/lib/slug";

type StoreAvatarProps = {
  name: string;
  logoUrl?: string | null;
  color?: string;
  /** Taille en px. */
  size?: number;
  className?: string;
};

/** Logo de la boutique, ou ses initiales sur sa couleur. */
export function StoreAvatar({ name, logoUrl, color = "#171717", size = 44, className }: StoreAvatarProps) {
  const radius = Math.round(size * 0.33);
  if (logoUrl) {
    return (
      // Image déjà réduite à l'envoi : pas besoin de next/image ici.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 border border-line-strong object-cover", className)}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center font-bold text-white", className)}
      style={{ width: size, height: size, borderRadius: radius, background: color, fontSize: Math.round(size * 0.38) }}
    >
      {initials(name || "Boutique")}
    </span>
  );
}
