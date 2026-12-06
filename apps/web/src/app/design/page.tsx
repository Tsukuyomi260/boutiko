import type { Metadata } from "next";
import { Plus, Settings, Trash2 } from "lucide-react";
import { WeekBars } from "@/components/charts/week-bars";
import { Badge, OrderStatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { ButtonStatesDemo } from "@/components/ui/button-demo";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Logo } from "@/components/ui/logo";
import { Segmented } from "@/components/ui/segmented";
import { StatCard } from "@/components/ui/stat-card";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const colors = [
  { name: "brand", hex: "#0D6A6A", use: "Principale — boutons, actions", cls: "bg-brand", dark: true },
  { name: "brand-2", hex: "#048263", use: "Secondaire — liens, états actifs", cls: "bg-brand-2", dark: true },
  { name: "accent", hex: "#06D6A0", use: "Vert vif — graphiques, pastilles, bouton +", cls: "bg-accent" },
  { name: "tint", hex: "#E6FBF6", use: "Fond léger — badges, sélection", cls: "bg-tint" },
  { name: "ink", hex: "#171717", use: "Texte principal", cls: "bg-ink", dark: true },
  { name: "ink-muted", hex: "#6B7280", use: "Texte secondaire", cls: "bg-ink-muted", dark: true },
  { name: "subtle", hex: "#F6F6F7", use: "Cartes plates", cls: "bg-subtle" },
  { name: "line", hex: "#EEEEEF", use: "Séparateurs", cls: "bg-line" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 className="text-xs font-semibold tracking-[0.06em] text-ink-muted uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-3">
        <Logo />
        <h1 className="text-[32px] leading-tight font-bold tracking-[-0.03em] sm:text-[40px]">Design system</h1>
        <p className="max-w-[640px] text-base leading-relaxed text-ink-soft">
          Plat, net, lisible. Aucune ombre portée, aucun soulèvement au survol : la hiérarchie vient de la
          typographie, de l&apos;espace et de bordures fines. Police : Plus Jakarta Sans.
        </p>
      </header>

      <Section title="Couleurs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {colors.map((c) => (
            <div key={c.name} className="flex flex-col gap-2">
              <div className={`h-20 rounded-card border border-line ${c.cls}`} />
              <div className="flex flex-col">
                <span className="text-sm font-semibold">
                  {c.name} · {c.hex}
                </span>
                <span className="text-[13px] text-ink-muted">{c.use}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[13px] text-ink-muted">
          Vert vif : jamais de texte blanc dessus (illisible). Texte foncé <code>#053B33</code> à la place.
        </p>
      </Section>

      <Section title="Typographie">
        <div className="flex flex-col gap-3">
          <p className="text-[40px] leading-tight font-semibold tracking-[-0.03em]">Vendez en 10 minutes</p>
          <p className="text-[28px] font-bold tracking-[-0.02em]">Vos produits</p>
          <p className="text-xl font-bold tracking-[-0.01em]">Dernières commandes</p>
          <p className="text-base leading-relaxed">Texte courant, lisible sur petit écran, même en plein soleil.</p>
          <p className="text-sm font-medium text-ink-soft">Libellés, boutons, tableaux</p>
          <p className="text-xs text-ink-muted">Légendes et aides sous les champs</p>
          <p className="text-2xl font-bold tabular-nums">1 250 000 F CFA</p>
        </div>
      </Section>

      <Section title="Boutons">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button>
            <Plus aria-hidden strokeWidth={2.4} />
            Publier le produit
          </Button>
          <Button variant="accent">Action vert vif</Button>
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
          <Button size="lg">Grand (mobile)</Button>
        </div>
      </Section>

      <Section title="Animations des boutons">
        <p className="text-sm text-ink-muted">
          Appuyez : le bouton s&apos;enfonce puis rebondit. Pendant l&apos;envoi, trois points ondulent ; une fois fini, une coche se dessine.
        </p>
        <ButtonStatesDemo />
      </Section>

      <Section title="Champs">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom de la boutique" defaultValue="Studio Awa" hint="Visible par vos clients." />
          <Field
            label="Numéro Mobile Money"
            prefix="+229"
            type="tel"
            defaultValue="97 00 00"
            error="Il manque des chiffres : un numéro a 8 chiffres."
          />
          <Field label="E-mail" type="email" placeholder="vous@exemple.com" />
          <Field label="Désactivé" disabled defaultValue="Non modifiable" />
        </div>
      </Section>

      <Section title="Badges et sélecteurs">
        <div className="flex flex-wrap gap-2">
          <OrderStatusBadge status="paid" />
          <OrderStatusBadge status="pending" />
          <OrderStatusBadge status="failed" />
          <OrderStatusBadge status="canceled" />
          <Badge tone="accent">Nouveau</Badge>
          <Badge tone="success" dot>
            En ligne
          </Badge>
        </div>
        <Segmented
          ariaLabel="Période"
          defaultValue="30d"
          options={[
            { value: "7d", label: "7 j" },
            { value: "30d", label: "30 j" },
            { value: "3m", label: "3 mois" },
          ]}
        />
      </Section>

      <Section title="Cartes">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Revenus du mois" value="482 500 F" trend={0.18} />
          <StatCard label="Visiteurs" value="1 920" trend={-0.04} />
          <Card>
            <CardHeader title="Carte bordure" description="Survol : rien ne bouge." />
          </Card>
          <Card variant="subtle">
            <CardHeader title="Carte grise" description="Pour les blocs secondaires." />
          </Card>
          <Card variant="brand" className="rounded-panel">
            <span className="text-[13px] text-[#cdedea]">Carte de marque</span>
            <p className="text-2xl font-bold">482 500 F</p>
          </Card>
          <Card className="flex flex-col gap-3">
            <CardHeader title="7 derniers jours" description="23 ventes" />
            <WeekBars days={SAMPLE_WEEK} />
          </Card>
        </div>
      </Section>
    </div>
  );
}

/** Données d'exemple, uniquement pour la page de design. */
const SAMPLE_WEEK = [
  { day: "Ven", value: 15_000, label: "15 000 F, 2 ventes" },
  { day: "Sam", value: 37_500, label: "37 500 F, 5 ventes" },
  { day: "Dim", value: 22_500, label: "22 500 F, 3 ventes" },
  { day: "Lun", value: 7_500, label: "7 500 F, 1 vente" },
  { day: "Mar", value: 40_000, label: "40 000 F, 4 ventes" },
  { day: "Mer", value: 25_000, label: "25 000 F, 3 ventes" },
  { day: "Jeu", value: 32_500, label: "32 500 F, 5 ventes" },
];
