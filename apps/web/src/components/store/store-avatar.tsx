import { Picture } from "@/components/ui/picture";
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
      <span className={cn("block shrink-0 overflow-hidden border border-line-strong bg-white", className)} style={{ width: size, height: size, borderRadius: radius }}>
        <Picture src={logoUrl} alt="" widths={size > 60 ? [240] : [120]} eager className="size-full object-cover" />
      </span>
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
