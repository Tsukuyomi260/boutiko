import { ArrowDownToLine, BellRing, Check, FileText, Play } from "lucide-react";
import type { ReactNode } from "react";
import { MiniBars } from "@/components/charts/mini-bars";
import { Trend } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { Section } from "./section";

const EXTRAS = ["Votre logo et vos couleurs", "Export vers Excel", "Pixel Meta pour vos publicités", "Fiches clients", "Prix barré et promotions", "Statistiques par pays"];

export function Features() {
  return (
    <Section
      title="Tout ce qu'il faut pour vendre un produit numérique."
      intro="La livraison, le suivi et la promotion sont déjà dedans. Vous vous occupez du contenu."
      className="pt-4 lg:pt-6"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:gap-4">
        <Feature
          className="lg:col-span-3"
          title="Vos ventes en direct"
          text="Solde, commandes, visites&nbsp;: le tableau de bord se met à jour dès qu'un client paie."
          art={<SalesArt />}
        />
        <Feature
          className="lg:col-span-3"
          title="La livraison est automatique"
          text="Dès le paiement validé, le client télécharge son fichier ou ouvre sa formation. Il reçoit aussi l'accès par e-mail."
          art={<DeliveryArt />}
        />
        <Feature className="lg:col-span-2" title="Des formations en leçons" text="Vidéos et textes, dans l'ordre que vous choisissez." art={<LessonsArt />} />
        <Feature className="lg:col-span-2" title="Des codes promo" text="En pourcentage ou en montant fixe, avec une date de fin ou un nombre limité." art={<PromoArt />} />
        <Feature className="sm:max-lg:col-span-2 lg:col-span-2" title="Prévenu à chaque vente" text="Connectez Telegram&nbsp;: un message arrive à chaque paiement réussi." art={<AlertArt />} />
      </div>
      <ul className="mt-5 flex flex-wrap gap-1.5 lg:mt-8 lg:gap-2">
        {EXTRAS.map((extra) => (
          <li key={extra} className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[13px] font-medium text-ink-soft lg:h-10 lg:gap-2 lg:px-4 lg:text-sm">
            <Check aria-hidden className="size-4 text-brand" strokeWidth={2.6} />
            {extra}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Feature({ title, text, art, className }: { title: string; text: string; art: ReactNode; className?: string }) {
  return (
    <article className={cn("flex flex-col overflow-hidden rounded-panel border border-line-strong", className)}>
      <div aria-hidden className="flex h-[212px] items-center justify-center bg-canvas px-5 lg:h-[236px]">
        {art}
      </div>
      <div className="flex flex-col gap-1.5 px-5 pt-4 pb-5 lg:px-6 lg:pt-5 lg:pb-6">
        <h3 className="text-xl leading-tight font-semibold tracking-[-0.025em]">{title}</h3>
        <p className="text-[15.5px] leading-normal text-pretty text-ink-soft">{text}</p>
      </div>
    </article>
  );
}

const SALES = [4, 6, 5, 8, 6, 9, 7, 10, 8, 12, 9, 11, 14, 10, 13, 12, 16, 11, 15, 18, 14, 17, 21, 16, 19, 18, 23, 20, 24, 28];

function SalesArt() {
  return (
    <div className="flex w-full max-w-[420px] flex-col gap-4 rounded-card bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm text-ink-muted">Revenus sur 30 jours</span>
          <span className="text-[32px] leading-tight font-medium tracking-[-0.035em] whitespace-nowrap">412 500 F</span>
        </div>
        <Trend value={0.52} />
      </div>
      <MiniBars values={SALES} className="h-[84px] gap-[3px]" />
    </div>
  );
}

function DeliveryArt() {
  return (
    <div className="flex w-full max-w-[420px] flex-col gap-4 rounded-card bg-white p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink">
          <Check className="size-[22px]" strokeWidth={2.8} />
        </span>
        <div className="flex flex-col leading-snug">
          <span className="text-[17px] font-semibold tracking-[-0.02em]">Merci Fatou&nbsp;!</span>
          <span className="text-sm text-ink-muted">Paiement de 4 500 F confirmé</span>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-[18px] border border-line-strong p-2.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-tint text-brand">
          <FileText className="size-[22px]" strokeWidth={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col leading-snug">
          <span className="truncate text-[15px] font-semibold">guide-couture.pdf</span>
          <span className="text-[13px] text-ink-muted">8,4 Mo</span>
        </span>
        <span className="flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white max-[400px]:px-3 sm:max-lg:px-3">
          <ArrowDownToLine className="size-4" strokeWidth={2.2} />
          <span className="max-[400px]:hidden sm:max-lg:hidden">Télécharger</span>
        </span>
      </div>
    </div>
  );
}

function LessonsArt() {
  return (
    <ol className="flex w-full max-w-[300px] flex-col gap-1.5 lg:gap-2">
      {["Prendre les mesures", "Tracer le patron", "Couper le tissu"].map((lesson, i) => (
        <li key={lesson} className={cn("flex items-center gap-3 rounded-[18px] bg-white p-2 lg:p-2.5", i > 0 && "text-ink-soft")}>
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", i === 0 ? "bg-brand text-white" : "bg-tint text-brand")}>
            {i === 0 ? <Play className="size-[18px] fill-current" strokeWidth={0} /> : <span className="text-sm font-bold">{i + 1}</span>}
          </span>
          <span className="text-[15px] font-semibold">{lesson}</span>
        </li>
      ))}
    </ol>
  );
}

function PromoArt() {
  return (
    <div className="flex items-stretch text-ink">
      <div className="flex flex-col justify-center gap-0.5 rounded-l-[22px] bg-white py-6 pr-6 pl-7">
        <span className="text-[13px] text-ink-muted">Code promo</span>
        <span className="text-2xl font-bold tracking-[0.02em]">AWA20</span>
      </div>
      <div className="relative flex items-center rounded-r-[22px] border-l-2 border-dashed border-brand/40 bg-accent px-6 text-[27px] font-bold tracking-[-0.03em] whitespace-nowrap text-accent-ink">
        −20&nbsp;%
        <span className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-canvas" />
        <span className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-canvas" />
      </div>
    </div>
  );
}

function AlertArt() {
  return (
    <div className="flex w-full max-w-[300px] items-start gap-3 rounded-[22px] bg-white p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint text-brand">
        <BellRing className="size-5" strokeWidth={1.9} />
      </span>
      <div className="flex flex-col gap-0.5 text-[14.5px] leading-snug">
        <span className="font-semibold">Nouvelle vente&nbsp;: 4 500 F</span>
        <span className="text-ink-soft">Guide complet de la couture</span>
        <span className="text-ink-soft">Orange Money, Sénégal</span>
        <span className="mt-1 text-[12.5px] text-ink-muted">À l&apos;instant</span>
      </div>
    </div>
  );
}
