import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { BagWatermark, Logo } from "@/components/ui/logo";
import { Countries } from "./_components/countries";
import { Features } from "./_components/features";
import { Hero } from "./_components/hero";
import { LOGIN_HREF, SECTIONS, START_HREF } from "./_components/links";
import { Pricing } from "./_components/pricing";
import { Questions } from "./_components/questions";
import { sectionTitle } from "./_components/section";
import { Steps } from "./_components/steps";

const SITE = `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site"}`;
const title = "Boutiko : vendez en ligne, soyez payé par Mobile Money";
const description =
  "Ouvrez votre boutique en 10 minutes et vendez vos ebooks, formations et services. Vos clients paient par Mobile Money dans 12 pays. 10 % par vente, sans abonnement.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Boutiko", locale: "fr_FR", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

/** Page d'accueil publique : la même pour tous, prête d'avance (aucune donnée à charger). */
export default function HomePage() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Steps />
        <Features />
        <Pricing />
        <Countries />
        <Questions />
        <FinalCall />
      </main>
      <Footer />
    </>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="mx-auto flex h-[68px] w-full max-w-[1320px] items-center justify-between gap-3 px-5 lg:h-20 lg:px-10">
        <Link href="/" aria-label="Boutiko, accueil" className="rounded-field">
          <Logo size={34} />
        </Link>
        <nav aria-label="Sections de la page" className="hidden lg:block">
          <ul className="flex gap-1">
            {SECTIONS.map((s) => (
              <li key={s.href}>
                <a href={s.href} className="pressable flex h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ink-soft hover:bg-line hover:text-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex gap-2">
          <ButtonLink href={LOGIN_HREF} variant="secondary" className="h-11 border-line-strong px-[18px] text-[14.5px] lg:h-12 lg:px-[22px] lg:text-[15px]">
            Se connecter
          </ButtonLink>
          <ButtonLink href={START_HREF} className="hidden sm:inline-flex">
            Créer ma boutique
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}

function FinalCall() {
  return (
    <section className="relative mx-3 overflow-hidden rounded-[32px] bg-brand text-white lg:mx-4">
      <BagWatermark className="-right-16 -bottom-24 size-[340px] lg:right-[6%] lg:-bottom-40 lg:size-[560px]" />
      <div className="relative mx-auto flex max-w-[1240px] flex-col items-start gap-6 px-6 py-14 sm:px-10 lg:gap-8 lg:py-24">
        <h2 className={`${sectionTitle} max-w-[640px] lg:text-[58px]`}>Votre savoir a de la valeur. Vendez-le.</h2>
        <p className="max-w-[460px] text-[17px] leading-normal text-on-brand lg:text-lg">Un e-mail suffit pour commencer. Vous ne payez que lorsque vous vendez.</p>
        <ButtonLink href={START_HREF} variant="accent" size="lg" className="w-full sm:w-auto lg:h-[58px] lg:px-8 lg:text-[17px]">
          Créer ma boutique
          <ArrowRight aria-hidden className="nudge" strokeWidth={2.4} />
        </ButtonLink>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-5 py-9 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:py-11">
      <Logo size={28} />
      <nav aria-label="Pied de page">
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {[...SECTIONS, { href: LOGIN_HREF, label: "Se connecter" }].map((s) => (
            <li key={s.href}>
              <a href={s.href} className="flex h-10 items-center rounded-field text-[14.5px] font-medium text-ink-muted hover:text-ink">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="text-[13.5px] text-ink-muted">© Boutiko, boutiques en ligne et Mobile Money</p>
    </footer>
  );
}
