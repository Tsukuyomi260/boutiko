import { ArrowLeft, Check } from "lucide-react";
import type { ReactNode } from "react";
import { DrawnCheck, IconButton } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/empty-state";
import { FormAlert } from "@/components/ui/form-alert";
import { cn } from "@/lib/cn";

/*
 * Formulaire en étapes, en plein écran : nouveau produit, nouvelle boutique.
 * Téléphone : une colonne blanche et les boutons en bas. Ordinateur : une carte, et l'aperçu à droite.
 */

/** Classes du panneau d'aperçu (ordinateur seulement, toujours à l'écran). */
export const WIZARD_PANEL = "sticky top-[86px] h-[calc(100dvh-108px)] max-h-[800px] min-h-[460px] max-lg:hidden";

const HEADER = "mx-auto flex w-full max-w-[640px] gap-3 px-4 py-3 sm:px-6 lg:min-h-[86px] lg:max-w-[1440px] lg:gap-5 lg:py-[18px]";
const COLUMNS = "mx-auto w-full max-w-[640px] flex-1 px-4 sm:px-6 lg:max-w-[1288px] lg:grid-cols-[minmax(0,1.45fr)_minmax(364px,1fr)] lg:gap-4";

type Steps = {
  names: readonly string[];
  /** Étape affichée, à partir de 1. */
  current: number;
  onGo: (step: number) => void;
  /** Enregistrement en cours : on ne change pas d'étape. */
  locked: boolean;
};

type WizardShellProps = {
  /** Avant le titre : la croix pour sortir, ou le logo. */
  lead: ReactNode;
  title: string;
  /** Absentes sur l'écran final. */
  steps?: Steps;
  /** Bouton qui fait avancer ; reçoit ses classes de taille. */
  next?: (className?: string) => ReactNode;
  /** Ordinateur : autre action, juste avant ce bouton. */
  extra?: ReactNode;
  /** Téléphone : bouton « Aperçu », à droite du titre. */
  aside?: ReactNode;
  /** Ordinateur : panneau de droite, avec les classes WIZARD_PANEL. */
  preview: ReactNode;
  children: ReactNode;
};

export function WizardShell({ lead, title, steps, next, extra, aside, preview, children }: WizardShellProps) {
  const back = (className?: string) =>
    steps && steps.current > 1 ? (
      <IconButton label="Étape précédente" className={className} disabled={steps.locked} onClick={() => steps.onGo(steps.current - 1)}>
        <ArrowLeft aria-hidden strokeWidth={2} />
      </IconButton>
    ) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-white lg:bg-canvas">
      <header className="sticky top-0 z-20 bg-white lg:bg-canvas">
        <div className={cn(HEADER, "flex-col lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center")}>
          <div className="flex min-w-0 items-center gap-3 lg:gap-3.5">
            {lead}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-base leading-snug font-semibold tracking-[-0.02em] lg:text-lg">{title}</span>
              {steps ? (
                <span className="text-[13px] leading-snug text-ink-muted lg:hidden">
                  Étape {steps.current} sur {steps.names.length} : {steps.names[steps.current - 1].toLowerCase()}
                </span>
              ) : null}
            </div>
            {aside}
          </div>
          {steps ? <Stepper {...steps} /> : null}
          {next ? (
            <div className="flex justify-end gap-2.5 max-lg:hidden">
              {back()}
              {extra}
              {next()}
            </div>
          ) : null}
        </div>
      </header>
      <main className={cn(COLUMNS, "pt-3 pb-32 lg:grid lg:items-start lg:pt-0 lg:pb-[22px]")}>
        <div className="lg:min-h-[min(800px,calc(100dvh-108px))] lg:rounded-panel lg:border lg:border-line-strong lg:bg-white lg:px-10 lg:pt-9 lg:pb-10">{children}</div>
        {preview}
      </main>
      {next ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-white lg:hidden">
          <div className="mx-auto flex w-full max-w-[640px] gap-2.5 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6">
            {back("size-[54px] border-field")}
            {next("h-[54px] flex-1 text-base")}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Ordinateur : les étapes en pastilles, cliquables une fois faites. Téléphone : une barre de progression. */
function Stepper({ names, current, onGo, locked }: Steps) {
  return (
    <>
      <ol aria-label="Étapes" className="flex gap-0.5 rounded-full border border-line-strong bg-white p-[5px] max-lg:hidden">
        {names.map((label, i) => {
          const n = i + 1;
          const done = n < current;
          const active = n === current;
          const pill = cn(
            "flex h-[38px] items-center gap-2 rounded-full pr-4 pl-2.5 text-sm font-semibold",
            active ? "bg-dark text-white" : done ? "text-success" : "text-ink-muted",
          );
          const content = (
            <>
              <span className={cn("flex size-[22px] items-center justify-center rounded-full text-xs font-bold", active ? "bg-accent text-accent-ink" : done ? "bg-success-bg" : "bg-subtle")}>
                {done ? <Check aria-hidden className="size-[13px]" strokeWidth={3} /> : n}
              </span>
              <span className={cn(!active && "max-xl:sr-only")}>{label}</span>
            </>
          );
          return (
            <li key={label} aria-current={active ? "step" : undefined}>
              {done && !locked ? (
                <button type="button" onClick={() => onGo(n)} className={cn(pill, "pressable hover:bg-line max-xl:pr-2.5")}>
                  {content}
                </button>
              ) : (
                <span className={cn(pill, !active && "max-xl:pr-2.5")}>{content}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="flex gap-1.5 lg:hidden">
        {names.map((label, i) => (
          <span key={label} className="h-[5px] flex-1 overflow-hidden rounded-full bg-line-strong">
            <span
              className="block h-full origin-left rounded-full bg-brand transition-transform duration-500 ease-[cubic-bezier(0.2,0.9,0.3,1)]"
              style={{ transform: `scaleX(${i < current ? 1 : 0})` }}
            />
          </span>
        ))}
      </div>
    </>
  );
}

type TitleProps = { title: string; subtitle: string };

function StepTitle({ title, subtitle }: TitleProps) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.035em] text-balance lg:text-[29px]">{title}</h1>
      <p className="text-base text-pretty text-ink-muted">{subtitle}</p>
    </div>
  );
}

/** Titre de l'écran final : une coche qui se dessine, puis la bonne nouvelle. */
export function DoneTitle(props: TitleProps) {
  return (
    <div className="flex flex-col items-start gap-4">
      <span className="flex size-16 items-center justify-center rounded-[22px] bg-accent text-accent-ink motion-safe:animate-pop">
        <DrawnCheck size={32} />
      </span>
      <StepTitle {...props} />
    </div>
  );
}

/** Erreur d'une étape ; `field` : le champ qui l'affiche. Sans champ, elle apparaît sous le titre. */
export type StepError = { message: string; field?: string };

type StepBodyProps = TitleProps & { error?: StepError; hidden?: boolean; onInput?: () => void; children: ReactNode };

export function StepBody({ title, subtitle, error, hidden, onInput, children }: StepBodyProps) {
  return (
    <section hidden={hidden} onInput={onInput} className="flex flex-col gap-6 motion-safe:animate-slide-in">
      <StepTitle title={title} subtitle={subtitle} />
      {error && !error.field && !hidden ? <FormAlert>{error.message}</FormAlert> : null}
      {children}
    </section>
  );
}

/** Écran d'attente : tout est déjà à sa place. */
export function WizardSkeleton({ lead, title }: Pick<WizardShellProps, "lead" | "title">) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className={cn(HEADER, "items-center lg:gap-3.5")}>
        {lead}
        <span className="text-base font-semibold tracking-[-0.02em] lg:text-lg">{title}</span>
      </header>
      <div aria-hidden className={cn(COLUMNS, "grid grid-cols-1 content-start gap-3")}>
        <SkeletonCard className="h-[180px] lg:h-[min(800px,calc(100dvh-108px))] lg:rounded-panel" />
        <SkeletonCard className="h-[340px] lg:hidden" />
        <div className="h-[min(800px,calc(100dvh-108px))] rounded-panel bg-tint-strong max-lg:hidden" />
      </div>
    </div>
  );
}
