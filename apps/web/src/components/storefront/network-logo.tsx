import type { PayNetwork } from "@/lib/payment-networks";

/**
 * Logos officiels des moyens de paiement (Wikimedia Commons), dans /public/payment-logos.
 * Une marque sans fichier affiche une pastille à sa couleur.
 */
export const LOGO_FILES: Record<string, string> = {
  mtn: "mtn.svg",
  orange: "orange.svg",
  airtel: "airtel.svg",
  mpesa: "mpesa.svg",
  moov: "moov.webp",
  mixx: "mixx.webp",
};

const Logo = ({ file, w, h }: { file: string; w: number; h: number }) => (
  // Petits fichiers statiques : pas besoin de next/image.
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/payment-logos/${file}`} alt="" width={w} height={h} loading="lazy" className="shrink-0 object-contain" style={{ width: w, height: h }} />
);

export function NetworkLogo({ network, size = 28 }: { network: PayNetwork; size?: number }) {
  if (network.brand === "card") {
    return (
      <span className="flex shrink-0 items-center gap-1">
        <Logo file="visa.svg" w={size * 1.25} h={size * 0.6} />
        <Logo file="mastercard.svg" w={size} h={size * 0.65} />
      </span>
    );
  }
  const file = LOGO_FILES[network.brand];
  // Le logo MTN 2022 (noir) se pose toujours sur le jaune MTN.
  if (network.brand === "mtn")
    return (
      <span className="flex shrink-0 items-center justify-center rounded-[6px] bg-[#FFCB05]" style={{ width: size * 1.3, height: size }}>
        <Logo file="mtn.svg" w={size * 1.1} h={size * 0.7} />
      </span>
    );
  if (file) return <Logo file={file} w={size * 1.3} h={size} />;
  return (
    <span className="flex shrink-0 items-center justify-center" style={{ width: size * 1.3, height: size }}>
      <span aria-hidden className="rounded-full ring-1 ring-black/10" style={{ width: size * 0.5, height: size * 0.5, background: network.color }} />
    </span>
  );
}
