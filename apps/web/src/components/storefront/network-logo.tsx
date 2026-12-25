import { CreditCard, Smartphone } from "lucide-react";
import { cn } from "@/lib/cn";
import { findNetwork, type PayNetwork } from "@/lib/payment-networks";

/**
 * Logos officiels des moyens de paiement (Wikimedia Commons), dans /public/payment-logos.
 * Une marque sans fichier affiche son initiale sur sa couleur.
 */
export const LOGO_FILES: Record<string, string> = {
  mtn: "mtn.svg",
  orange: "orange.svg",
  airtel: "airtel.svg",
  mpesa: "mpesa.svg",
  moov: "moov.webp",
  mixx: "mixx.webp",
};

/** Couleur claire (« #1DC8F2 ») : l'initiale s'y lit mieux en foncé. */
function isLight(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 145;
}

/** Fond et largeur du logo dans la tuile. Les marques sur fond blanc ont une bordure. */
const TILES: Record<string, { bg: string; width: string }> = {
  mtn: { bg: "#FFCB05", width: "84%" },
  orange: { bg: "#FF7900", width: "84%" },
  airtel: { bg: "#FFFFFF", width: "66%" },
  mpesa: { bg: "#FFFFFF", width: "84%" },
  moov: { bg: "#FFFFFF", width: "100%" },
  mixx: { bg: "#FFFFFF", width: "100%" },
};

/**
 * Moyen de paiement dans un carré arrondi, toujours de la même taille : listes, tableaux,
 * choix du réseau. Marque sans logo : son initiale sur sa couleur. Le nom s'affiche à côté.
 */
export function NetworkTile({ network, size = 40, className }: { network: PayNetwork | null; size?: number; className?: string }) {
  const frame = cn("flex shrink-0 items-center justify-center overflow-hidden", className);
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.33) };
  const tile = network ? TILES[network.brand] : undefined;
  const file = network ? LOGO_FILES[network.brand] : undefined;

  if (tile && file)
    return (
      <span aria-hidden className={cn(frame, tile.bg === "#FFFFFF" && "border border-line-strong")} style={{ ...style, background: tile.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/payment-logos/${file}`} alt="" loading="lazy" className="block object-contain" style={{ width: tile.width, height: tile.width === "100%" ? "100%" : "auto" }} />
      </span>
    );
  if (!network || network.brand === "card")
    return (
      <span aria-hidden className={cn(frame, "border border-line-strong bg-white text-ink-muted")} style={style}>
        {network ? <CreditCard style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.8} /> : <Smartphone style={{ width: size * 0.45, height: size * 0.45 }} strokeWidth={1.8} />}
      </span>
    );
  return (
    <span aria-hidden className={cn(frame, "font-extrabold", isLight(network.color) ? "text-ink" : "text-white")} style={{ ...style, background: network.color, fontSize: size * 0.42 }}>
      {network.label.charAt(0)}
    </span>
  );
}

/** Les moyens de paiement montrés d'un coup d'œil : un par marque connue. */
export const SHOWN_NETWORKS = ["orange_sn", "mtn_bj", "moov_bf", "airtel_cd", "vodacom_cd", "togocel"].map((code) => findNetwork(code)!);

/** Les logos des opérateurs, côte à côte. */
export function NetworkRow({ size, className }: { size: number; className?: string }) {
  return (
    <div className={cn("flex", className)}>
      {SHOWN_NETWORKS.map((network) => (
        <NetworkTile key={network.code} network={network} size={size} />
      ))}
    </div>
  );
}
