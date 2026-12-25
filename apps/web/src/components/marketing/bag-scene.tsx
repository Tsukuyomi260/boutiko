import { Flag } from "@/components/storefront/flag";
import { NetworkRow, NetworkTile, SHOWN_NETWORKS } from "@/components/storefront/network-logo";
import { cn } from "@/lib/cn";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { SamplePhone } from "./sample-store";

/** Notification « Vente reçue », découpée dans le fond de marque par un anneau de la même couleur. */
export function SaleChip({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-[24px] bg-white py-3.5 pr-5 pl-3.5 text-ink ring-7 ring-brand", className)}>
      <NetworkTile network={SHOWN_NETWORKS[0]} size={46} />
      <div className="flex flex-col gap-px whitespace-nowrap">
        <span className="text-[13px] font-semibold text-ink-muted">Vente reçue</span>
        <span className="text-[19px] leading-tight font-bold tracking-[-0.02em]">+4 500 F CFA</span>
      </div>
    </div>
  );
}

/** Le nombre de pays où l'acheteur peut payer. */
export function CountriesChip({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-[52px] items-center gap-2.5 rounded-full bg-white pr-[18px] pl-3.5 text-[15px] font-bold whitespace-nowrap text-ink ring-7 ring-brand", className)}>
      <span className="flex gap-[5px]">
        {["BJ", "CI", "SN"].map((code) => (
          <Flag key={code} code={code} className="h-[18px] w-[27px] rounded-[4px] ring-0" />
        ))}
      </span>
      {PAY_COUNTRIES.length} pays
    </div>
  );
}

/**
 * Le sac de Boutiko, une boutique qui en sort et la vente qui arrive (680 × 640 px, posé en bas).
 * L'illustration ne porte aucune information : elle est masquée aux lecteurs d'écran.
 * Le parent est `relative overflow-hidden` sur fond de marque ; la taille se règle avec `scale-*`.
 */
export function BagScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("absolute bottom-0 left-1/2 h-[640px] w-[680px] origin-bottom -translate-x-1/2", className)}>
      <svg width="680" height="640" viewBox="0 0 680 640" fill="none" className="absolute inset-0">
        <path d="M156 520V208a184 184 0 0 1 368 0v312" className="stroke-brand-hover" strokeWidth="44" />
      </svg>
      <SamplePhone className="absolute top-10 left-[197px]" />
      <svg width="720" height="172" viewBox="0 0 720 172" fill="none" className="absolute bottom-0 -left-2.5 max-w-none">
        <path d="M640 30 706 172H610z" fill="#048263" />
        <path d="M58 0H622c24 0 41 20 37 43L638 172H42L21 43C17 20 34 0 58 0z" className="fill-brand-deep" />
      </svg>
      <div className="absolute inset-x-0 bottom-9 flex flex-col items-center gap-3.5">
        <span className="text-sm font-semibold text-on-brand">Vos clients paient avec leur Mobile Money</span>
        <NetworkRow size={54} className="gap-3" />
      </div>
      <SaleChip className="absolute top-[196px] left-[446px]" />
      <CountriesChip className="absolute top-[352px] left-3" />
    </div>
  );
}
