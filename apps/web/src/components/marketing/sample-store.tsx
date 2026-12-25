import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { cn } from "@/lib/cn";

/*
 * Boutique d'exemple des pages publiques (accueil, connexion). Tout est dessiné :
 * aucune photo à télécharger, et le travail d'aucun vendeur n'est montré.
 */

/** Couverture du produit d'exemple : un guide de couture. */
export function SampleCover({ className }: { className?: string }) {
  const title = { fontSize: 26, fontWeight: 800, letterSpacing: "-0.9px", fill: "#3A1D10" } as const;
  return (
    <svg aria-hidden viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice" className={cn("block", className)}>
      <rect width="240" height="240" fill="#F7C65B" />
      <path d="M0 180c46-22 84 18 132 2s74-40 108-30v88H0z" fill="#EFAE35" />
      <g transform="translate(136 98)">
        <rect x="8" y="10" width="68" height="88" fill="#C2402F" />
        <path d="M8 26h68M8 42h68M8 58h68M8 74h68" stroke="#A53324" strokeWidth="4" />
        <rect width="84" height="18" rx="7" fill="#7B3F1E" />
        <rect y="92" width="84" height="18" rx="7" fill="#7B3F1E" />
      </g>
      <path d="M146 178c-22 30-52-6-78 10s-10 40 18 26" fill="none" stroke="#C2402F" strokeWidth="5" strokeLinecap="round" />
      <path d="M88 214 42 122" stroke="#3A1D10" strokeWidth="6" strokeLinecap="round" />
      <path d="m48 134-3-6" stroke="#F7C65B" strokeWidth="2.4" strokeLinecap="round" />
      <text x="20" y="55" style={title}>
        Guide complet
      </text>
      <text x="20" y="84" style={title}>
        de la couture
      </text>
    </svg>
  );
}

/** Page produit telle que l'acheteur la voit sur son téléphone (286 × 560 px). */
export function SamplePhone({ className }: { className?: string }) {
  return (
    <div
      style={{ "--store": "#a8321f" } as CSSProperties}
      className={cn("h-[560px] w-[286px] overflow-hidden rounded-[46px] border-[9px] border-dark bg-white text-ink", className)}
    >
      <div className="flex h-[52px] items-center gap-2 px-4 pt-1">
        <StoreAvatar name="Atelier Awa" color="var(--store)" size={28} />
        <span className="text-sm font-bold tracking-[-0.01em]">Atelier Awa</span>
        <VerifiedBadge size={15} />
      </div>
      <SampleCover className="mx-3 h-[206px] w-[244px] rounded-[20px]" />
      <div className="flex flex-col items-center gap-1.5 px-3.5 pt-3.5 text-center">
        <span className="text-[15.5px] font-bold tracking-[-0.02em] whitespace-nowrap">Guide complet de la couture</span>
        <span className="flex items-center gap-2 text-[17px] font-bold whitespace-nowrap">
          4 500 F CFA
          <span className="text-[13px] font-medium text-ink-muted line-through">7 500 F</span>
        </span>
        <span className="mt-1.5 flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--store)] text-[14.5px] font-bold text-white">
          Acheter maintenant
          <ArrowRight className="size-[17px]" strokeWidth={2.4} />
        </span>
      </div>
    </div>
  );
}
