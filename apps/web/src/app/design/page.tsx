import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Package, Plus, Settings, Trash2 } from "lucide-react";
import { WeekBars } from "@/components/charts/week-bars";
import { NetworkRow } from "@/components/storefront/network-logo";
import { Amount } from "@/components/ui/amount";
import { Badge, OrderStatusBadge, PayoutStatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { ButtonStatesDemo } from "@/components/ui/button-demo";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Logo } from "@/components/ui/logo";
import { Segmented } from "@/components/ui/segmented";
import { StatCard } from "@/components/ui/stat-card";

export const metadata: Metadata = { title: "Charte Boutiko", robots: { index: false } };

/** Les valeurs exactes sont dans globals.css. */
const COLORS = [
  { name: "brand", use: "Boutons, liens", cls: "bg-brand" },
  { name: "accent", use: "Touches vives, «\u00a0Retirer\u00a0»", cls: "bg-accent" },
  { name: "dark", use: "Menu et onglet actifs", cls: "bg-dark" },
  { name: "tint", use: "Icônes, sélection", cls: "bg-tint" },
  { name: "canvas", use: "Fond des pages", cls: "bg-canvas" },
  { name: "ink", use: "Texte principal", cls: "bg-ink" },
  { name: "ink-muted", use: "Texte discret", cls: "bg-ink-muted" },
  { name: "line-strong", use: "Bordures de cartes", cls: "bg-line-strong" },
];

const RULES = [
  "Aucune ombre, rien ne se soulève au survol\u00a0: une bordure fine et de l'espace suffisent.",
  "Cartes blanches très arrondies sur un fond légèrement teinté.",
  "Jamais de texte blanc sur le vert vif\u00a0: il serait illisible.",
  "Une couleur ne porte jamais un sens seule\u00a0: toujours un mot ou une icône avec.",
  "Boutons principaux d'au moins 48\u00a0px de haut\u00a0: faciles à toucher sur un petit téléphone.",
];

export default function DesignPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-3.5 py-8 sm:px-6 lg:gap-4 lg:py-12">
        <header className="flex flex-col gap-5 px-1 pb-3">
          <Logo />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.035em] lg:text-[42px]">La charte de Boutiko</h1>
            <p className="max-w-[620px] text-base text-pretty text-ink-soft">Couleurs, textes et boutons partagés par toutes les pages.</p>
          </div>
        </header>

        <Section title="Couleurs">
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
            {COLORS.map((c) => (
              <li key={c.name} className="flex flex-col gap-2">
                <span aria-hidden className={`h-20 rounded-[20px] border border-line-strong ${c.cls}`} />
                <span className="flex flex-col leading-[1.4]">
                  <span className="text-[14.5px] font-semibold">{c.name}</span>
                  <span className="text-[13px] text-ink-muted">{c.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
          <Section title="Règles">
            <ul className="flex flex-col gap-3 text-[15px] text-pretty text-ink-soft">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-3">
                  <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-brand" />
                  {rule}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Textes">
            <div className="flex flex-col gap-3">
              <p className="text-[29px] leading-[1.2] font-semibold tracking-[-0.035em]">Titre d&apos;une page</p>
              <p className="text-lg font-semibold tracking-[-0.02em]">Titre d&apos;une carte</p>
              <p className="text-[15px]">Texte courant, lisible en plein soleil.</p>
              <p className="text-sm text-ink-muted">Précision sous un champ ou un chiffre.</p>
              <p className="text-[42px] leading-tight font-medium tracking-[-0.035em]">
                <Amount value={248500} currency="XOF" />
              </p>
            </div>
          </Section>
        </div>

        <Section title="Boutons">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button>
              <Plus aria-hidden className="turn" strokeWidth={2.3} />
              Ajouter un produit
            </Button>
            <Button variant="accent">Retirer</Button>
            <Button variant="soft">Relancer</Button>
            <Button variant="secondary">Aperçu</Button>
            <Button variant="ghost">Annuler</Button>
            <Button variant="danger">
              <Trash2 aria-hidden />
              Supprimer
            </Button>
            <Button disabled>Désactivé</Button>
            <IconButton label="Réglages">
              <Settings aria-hidden />
            </IconButton>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button size="sm">Petit</Button>
            <Button size="md">Moyen</Button>
            <Button size="lg">Grand</Button>
          </div>
          <p className="text-sm text-ink-muted">Pendant l&apos;envoi, trois points ondulent&nbsp;; ensuite une coche se dessine. Essayez&nbsp;:</p>
          <ButtonStatesDemo />
        </Section>

        <Section title="Champs et messages">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de la boutique" defaultValue="Atelier Awa" hint="Visible par vos clients." />
            <Field label="Prix" defaultValue="0" error="Indiquez un prix." />
          </div>
          <FormAlert>Vérifiez votre connexion, puis réessayez.</FormAlert>
        </Section>

        <Section title="États et filtres">
          <div className="flex flex-wrap gap-2">
            <OrderStatusBadge status="paid" />
            <OrderStatusBadge status="pending" />
            <OrderStatusBadge status="failed" />
            <OrderStatusBadge status="abandoned" />
            <PayoutStatusBadge status="approved" />
            <PayoutStatusBadge status="paid" />
            <Badge tone="accent">Nouveau</Badge>
          </div>
          <Segmented
            ariaLabel="Période"
            className="self-start"
            defaultValue="30"
            options={[
              { value: "7", label: "7 jours" },
              { value: "30", label: "30 jours" },
            ]}
          />
          <NetworkRow size={44} className="gap-2.5" />
        </Section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          <StatCard label="Revenus" value={<Amount value={426000} currency="XOF" short />} trend={0.57} />
          <StatCard label="Visites" value="1 204" trend={-0.04} note="Sur 30 jours" />
          <Card className="flex flex-col gap-3 sm:col-span-2">
            <CardHeader title="7 derniers jours" description="23 ventes" />
            <WeekBars days={SAMPLE_WEEK} />
          </Card>
        </div>
        <EmptyState icon={Package} title="Pas encore de produit" action={<Button>Ajouter un produit</Button>}>
          Une page vide dit toujours quoi faire ensuite.
        </EmptyState>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" className="flex flex-col gap-5">
      <CardHeader title={title} />
      {children}
    </Card>
  );
}

/** Données d'exemple, uniquement pour cette page. */
const SAMPLE_WEEK = [
  { day: "Ven", value: 15_000, label: "15 000 F, 2 ventes" },
  { day: "Sam", value: 37_500, label: "37 500 F, 5 ventes" },
  { day: "Dim", value: 22_500, label: "22 500 F, 3 ventes" },
  { day: "Lun", value: 7_500, label: "7 500 F, 1 vente" },
  { day: "Mar", value: 40_000, label: "40 000 F, 4 ventes" },
  { day: "Mer", value: 25_000, label: "25 000 F, 3 ventes" },
  { day: "Jeu", value: 32_500, label: "32 500 F, 5 ventes" },
];
