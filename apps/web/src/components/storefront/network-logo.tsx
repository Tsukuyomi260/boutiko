import { CreditCard } from "lucide-react";
import type { PayNetwork } from "@/lib/payment-networks";

/**
 * Logos officiels des moyens de paiement, servis depuis /public/payment-logos/<marque>.svg|png.
 * Une marque sans fichier affiche une pastille à sa couleur.
 */
export const LOGO_FILES: Record<string, string> = {};

export function NetworkLogo({ network, size = 28 }: { network: PayNetwork; size?: number }) {
  const file = LOGO_FILES[network.brand];
  if (file) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/payment-logos/${file}`} alt="" width={size} height={size} className="shrink-0 rounded-[6px] object-contain" style={{ width: size, height: size }} />
    );
  }
  if (network.brand === "card") return <CreditCard aria-hidden className="shrink-0 text-ink-soft" style={{ width: size * 0.75, height: size * 0.75 }} strokeWidth={1.8} />;
  return <span aria-hidden className="shrink-0 rounded-full ring-1 ring-black/10" style={{ width: size * 0.5, height: size * 0.5, background: network.color }} />;
}
