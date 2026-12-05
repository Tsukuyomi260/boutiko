import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

/** Accueil provisoire, en attendant la vraie page d'accueil Boutiko. */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-5">
      <Logo size={40} />
      <div className="flex flex-col gap-3">
        <h1 className="text-[32px] leading-tight font-bold tracking-[-0.03em]">
          Votre boutique en ligne, prête en 10 minutes.
        </h1>
        <p className="text-base leading-relaxed text-ink-soft">
          Vendez vos ebooks, formations et services. Encaissez par Mobile Money et carte.
        </p>
      </div>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <ButtonLink href="/dashboard" size="lg">
          Voir le tableau de bord
        </ButtonLink>
        <ButtonLink href="/design" size="lg" variant="secondary">
          Design system
        </ButtonLink>
      </div>
    </main>
  );
}
