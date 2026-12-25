import { Check } from "lucide-react";
import Link from "next/link";
import { BagScene } from "@/components/marketing/bag-scene";
import { NetworkRow } from "@/components/storefront/network-logo";
import { Logo } from "@/components/ui/logo";

/** Grand écran : panneau de marque à droite du formulaire. */
export function LoginPanel() {
  return (
    <section
      aria-label="Ce que fait Boutiko"
      className="relative hidden min-h-[504px] min-w-0 flex-[1.25] overflow-hidden rounded-[32px] bg-brand text-white lg:block"
    >
      <div className="login-title flex max-w-[600px] flex-col gap-3.5 px-12 pt-12">
        <h2 className="text-[42px] leading-[1.1] font-semibold tracking-[-0.035em] text-balance">
          Vendez en ligne, soyez payé par Mobile&nbsp;Money.
        </h2>
        <p className="text-[17px] text-balance text-on-brand">10&nbsp;% de commission, uniquement quand vous vendez.</p>
      </div>
      <BagScene className="login-scene" />
    </section>
  );
}

/** Téléphone et tablette : le même message en carte, au-dessus du formulaire. */
export function LoginIntro() {
  return (
    <div className="login-intro relative h-[312px] shrink-0 overflow-hidden rounded-panel bg-brand px-5 pt-[18px] text-white lg:hidden">
      <Link href="/" aria-label="Boutiko, accueil" className="block w-fit rounded-[14px]">
        <Logo size={26} onBrand className="[&>span:last-child]:text-[19px]!" />
      </Link>
      <p className="login-intro-title mt-[22px] max-w-[300px] text-[27px] leading-[1.16] font-semibold tracking-[-0.03em] sm:max-w-none">
        Vendez en ligne, soyez payé par Mobile&nbsp;Money.
      </p>
      <div aria-hidden className="absolute bottom-0 left-1/2 h-[154px] w-[366px] -translate-x-1/2">
        <div className="login-intro-sale absolute top-0 left-1/2 flex h-[86px] w-[248px] -translate-x-1/2 gap-3 rounded-[22px] bg-white px-3.5 py-[11px] text-ink">
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-ink">
            <Check className="size-[22px]" strokeWidth={2.8} />
          </span>
          <span className="flex flex-col">
            <span className="text-[12.5px] leading-[1.4] font-semibold text-ink-muted">Vente reçue</span>
            <span className="text-lg leading-[1.35] font-bold tracking-[-0.02em]">+4 500 F CFA</span>
          </span>
        </div>
        <svg width="366" height="92" viewBox="0 0 366 92" className="absolute bottom-0 left-0 overflow-visible">
          <path d="M334 14 372 92H316z" fill="#048263" />
          <path d="M36 0H322c17 0 29 14 26 30L337 92H21L10 30C7 14 19 0 36 0z" className="fill-brand-deep" />
        </svg>
        <NetworkRow size={40} className="absolute inset-x-0 bottom-[22px] justify-center gap-2" />
      </div>
    </div>
  );
}
