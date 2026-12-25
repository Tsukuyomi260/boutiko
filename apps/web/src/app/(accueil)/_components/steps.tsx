import { Check, Globe, Link2 } from "lucide-react";
import type { ReactNode } from "react";
import { SampleCover } from "@/components/marketing/sample-store";
import { StoreAvatar } from "@/components/store/store-avatar";
import { cn } from "@/lib/cn";
import { Section } from "./section";

const STEPS: { title: string; text: string; art: ReactNode }[] = [
  {
    title: "Créez votre boutique",
    text: "Un nom, une couleur, votre logo si vous en avez un. Elle a tout de suite son adresse.",
    art: <StoreArt />,
  },
  {
    title: "Ajoutez votre produit",
    text: "Déposez le fichier, vos leçons ou votre service, puis fixez votre prix.",
    art: <ProductArt />,
  },
  {
    title: "Partagez le lien",
    text: "Sur WhatsApp, Facebook ou TikTok. Le client paie avec son Mobile Money, vous êtes prévenu aussitôt.",
    art: <ShareArt />,
  },
];

export function Steps() {
  return (
    <Section id="comment" title="De l'idée à la première vente en trois étapes." className="lg:pb-20">
      <ol className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex flex-col rounded-panel bg-canvas p-2 sm:max-lg:grid sm:max-lg:grid-cols-2 sm:max-lg:items-center">
            <div aria-hidden className="flex h-[236px] items-center lg:h-[270px] justify-center overflow-hidden rounded-card bg-tint-strong px-5">
              {step.art}
            </div>
            <div className="flex flex-col gap-2 px-4 pt-5 pb-5 lg:pt-6 lg:pb-6">
              <h3 className="flex items-center gap-3 text-[21px] leading-tight font-semibold tracking-[-0.025em]">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-dark text-[15px] font-bold tracking-normal text-white">{i + 1}</span>
                {step.title}
              </h3>
              <p className="text-[15.5px] leading-normal text-pretty text-ink-soft">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

const artCard = "w-full max-w-[300px] rounded-[22px] bg-white p-4";

function StoreArt() {
  const colors = ["#048263", "#0D6A6A", "#1D4ED8", "#6D28D9", "#A8321F", "#171717"];
  return (
    <div className={cn(artCard, "flex flex-col gap-4")}>
      <div className="flex items-center gap-3">
        <StoreAvatar name="Atelier Awa" color="#A8321F" size={50} />
        <div className="flex flex-col leading-snug">
          <span className="text-[13px] text-ink-muted">Nom de la boutique</span>
          <span className="text-[17px] font-semibold tracking-[-0.02em]">Atelier Awa</span>
        </div>
      </div>
      <div className="flex justify-between">
        {colors.map((c) => (
          <span
            key={c}
            className={cn("flex size-9 items-center justify-center rounded-full text-white", c === "#A8321F" && "ring-2 ring-dark ring-offset-2")}
            style={{ background: c }}
          >
            {c === "#A8321F" ? <Check className="size-4" strokeWidth={3} /> : null}
          </span>
        ))}
      </div>
      <span className="flex h-11 items-center gap-2 rounded-full bg-canvas px-4 text-[14.5px] font-semibold whitespace-nowrap">
        <Globe className="size-[18px] shrink-0 text-brand" strokeWidth={1.9} />
        atelier-awa.boutiko.site
      </span>
    </div>
  );
}

function ProductArt() {
  return (
    <div className={cn(artCard, "flex flex-col gap-3.5")}>
      <div className="flex items-center gap-3">
        <SampleCover className="size-[74px] shrink-0 rounded-[18px]" />
        <div className="flex min-w-0 flex-col gap-0.5 leading-snug">
          <span className="text-[16px] font-semibold tracking-[-0.02em]">Guide complet de la couture</span>
          <span className="text-[13px] text-ink-muted">Fichier à télécharger</span>
        </div>
      </div>
      <div className="flex h-[52px] items-center justify-between rounded-field border-[1.5px] border-brand px-4 ring-4 ring-brand/14">
        <span className="text-lg font-semibold">4 500</span>
        <span className="text-[15px] font-medium text-ink-muted">F CFA</span>
      </div>
      <span className="px-1 text-sm text-ink-soft">
        Vous recevez <strong className="font-semibold text-ink">4 050 F</strong> par vente
      </span>
    </div>
  );
}

function ShareArt() {
  return (
    <div className="flex w-full max-w-[300px] flex-col gap-3">
      <div className="ml-7 flex flex-col gap-2 rounded-[22px] rounded-br-[8px] bg-brand p-2 text-white">
        <div className="flex items-center gap-3 rounded-[16px] bg-brand-deep p-2">
          <SampleCover className="size-[54px] shrink-0 rounded-[12px]" />
          <div className="flex min-w-0 flex-col leading-snug">
            <span className="truncate text-[14.5px] font-semibold">Guide complet de la couture</span>
            <span className="flex items-center gap-1 text-[12.5px] text-on-brand">
              <Link2 className="size-3.5 shrink-0" strokeWidth={2.2} />
              <span className="truncate">atelier-awa.boutiko.site</span>
            </span>
          </div>
        </div>
        <span className="px-2 pb-1 text-[14.5px]">Mon guide est en ligne&nbsp;!</span>
      </div>
      <div className="mr-7 flex items-center gap-3 rounded-[22px] bg-white p-3">
        <span className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-ink">
          <Check className="size-[22px]" strokeWidth={2.8} />
        </span>
        <div className="flex flex-col whitespace-nowrap">
          <span className="text-[12.5px] leading-[1.4] font-semibold text-ink-muted">Vente reçue</span>
          <span className="text-lg leading-[1.3] font-bold tracking-[-0.02em]">+4 500 F CFA</span>
        </div>
      </div>
    </div>
  );
}
