import { ArrowRight, Check } from "lucide-react";
import { BagScene, SaleChip } from "@/components/marketing/bag-scene";
import { SamplePhone } from "@/components/marketing/sample-store";
import { NetworkRow } from "@/components/storefront/network-logo";
import { ButtonLink } from "@/components/ui/button";
import { START_HREF } from "./links";

const POINTS = ["Gratuit à l'ouverture", "Sans abonnement", "Sans mot de passe"];

export function Hero() {
  return (
    <section className="relative mx-3 overflow-hidden rounded-[32px] bg-brand text-white lg:mx-4">
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 lg:min-h-[min(720px,calc(100dvh-96px))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="flex flex-col justify-center gap-6 px-6 pt-11 pb-10 sm:items-center sm:text-center lg:items-start lg:gap-7 lg:py-12 lg:pr-0 lg:pl-14 lg:text-left">
          <h1 className="hero-title max-w-[620px] text-[clamp(35px,10.5vw,44px)] leading-[1.04] font-semibold tracking-[-0.045em] text-balance sm:text-[54px]">
            Vendez en ligne, soyez payé par Mobile&nbsp;Money.
          </h1>
          <p className="max-w-[500px] text-[17px] leading-normal text-pretty text-on-brand lg:text-[19px]">
            Ebooks, formations, coaching&nbsp;: ouvrez votre boutique en 10&nbsp;minutes et partagez le lien. Boutiko prend 10&nbsp;%, uniquement
            quand vous vendez.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <ButtonLink href={START_HREF} variant="accent" size="lg" className="lg:h-[58px] lg:px-8 lg:text-[17px]">
              Créer ma boutique
              <ArrowRight aria-hidden className="nudge" strokeWidth={2.4} />
            </ButtonLink>
            <a
              href="#comment"
              className="pressable flex h-[54px] items-center justify-center rounded-full border border-white/30 px-6 text-base font-semibold whitespace-nowrap text-white hover:bg-brand-hover lg:h-[58px] lg:px-7 lg:max-xl:hidden"
            >
              Comment ça marche
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[14.5px] font-medium text-on-brand sm:justify-center lg:justify-start">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-1.5">
                <Check aria-hidden className="size-4 text-accent" strokeWidth={3} />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative hidden lg:block">
          <BagScene className="hero-scene" />
        </div>
        <PhoneScene />
      </div>
    </section>
  );
}

/** Téléphone : la boutique, la notification de vente et le sac, empilés au lieu d'être côte à côte. */
function PhoneScene() {
  return (
    <div aria-hidden className="relative mx-auto h-[484px] w-[366px] max-w-full lg:hidden">
      <div className="absolute inset-y-0 left-1/2 w-[366px] -translate-x-1/2">
        <svg width="366" height="484" viewBox="0 0 366 484" fill="none" className="absolute inset-0 overflow-visible">
          <path d="M46 400V152a137 137 0 0 1 274 0v248" className="stroke-brand-hover" strokeWidth="30" />
        </svg>
        <SamplePhone className="absolute top-1.5 left-1/2 origin-top -translate-x-1/2 scale-[0.84]" />
        <SaleChip className="absolute top-[304px] left-1/2 h-[92px] w-[270px] -translate-x-1/2 items-start" />
        <svg width="366" height="112" viewBox="0 0 366 112" fill="none" className="absolute bottom-0 left-0 overflow-visible">
          <path d="M336 18 376 112H318z" fill="#048263" />
          <path d="M34 0H324c18 0 31 15 28 33L340 112H18L6 33C3 15 16 0 34 0z" className="fill-brand-deep" />
        </svg>
        <NetworkRow size={42} className="absolute inset-x-0 bottom-[34px] justify-center gap-2" />
      </div>
    </div>
  );
}
