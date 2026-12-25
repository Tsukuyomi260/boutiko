import { Plus } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { sectionTitle } from "./section";

const QUESTIONS = [
  {
    q: "Qu'est-ce que je peux vendre\u00a0?",
    a: "Des fichiers (ebooks, PDF, modèles, musique), des formations en leçons, et des services comme le coaching ou la consultation.",
  },
  {
    q: "Faut-il savoir créer un site\u00a0?",
    a: "Non. Vous choisissez un nom et une couleur, et votre boutique a tout de suite son adresse, par exemple atelier-awa.boutiko.site.",
  },
  {
    q: "Combien ça coûte\u00a0?",
    a: "Rien à l'ouverture, et aucun abonnement. Boutiko garde 10 % de chaque vente. Le solde que vous voyez est déjà votre part, commission déduite.",
  },
  {
    q: "Comment mes clients paient-ils\u00a0?",
    a: "Avec leur compte Mobile Money. Ils choisissent leur pays et leur opérateur, entrent leur numéro, puis valident le paiement. Ils n'ont pas de compte à créer.",
  },
  {
    q: "Comment je récupère mon argent\u00a0?",
    a: `Vous demandez un retrait depuis votre tableau de bord, dès ${formatMoney(1000)}. Après vérification, l'argent est envoyé sur votre compte Mobile Money.`,
  },
  {
    q: "Est-ce que je peux vendre hors de mon pays\u00a0?",
    a: `Oui. Le même lien fonctionne dans ${PAY_COUNTRIES.length} pays d'Afrique francophone, et chaque client paie avec l'opérateur de son pays.`,
  },
];

export function Questions() {
  return (
    <section id="questions" className="mx-auto grid w-full max-w-[1240px] scroll-mt-24 gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:pb-24">
      <h2 className={`${sectionTitle} px-1`}>Les questions qu&apos;on nous pose souvent.</h2>
      <div className="flex flex-col gap-2.5">
        {QUESTIONS.map(({ q, a }, i) => (
          <details key={q} name="questions" open={i === 0} className="group rounded-card bg-canvas">
            <summary className="flex min-h-[62px] cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-4 text-[17px] leading-snug font-semibold tracking-[-0.015em] lg:px-6 [&::-webkit-details-marker]:hidden">
              {q}
              <Plus aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-45" strokeWidth={2.2} />
            </summary>
            <p className="max-w-[620px] px-5 pb-5 text-[16px] leading-relaxed text-pretty text-ink-soft lg:px-6 lg:pb-6">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
