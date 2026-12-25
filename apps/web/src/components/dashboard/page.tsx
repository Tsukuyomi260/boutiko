import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { iconButtonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { NotificationsBell } from "./notifications-bell";

/** Colonne d'une page du tableau de bord, à droite du menu. */
export function Page({ children, narrow, className }: { children: ReactNode; /** Formulaires et réglages : lignes plus courtes. */ narrow?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-3 px-3.5 pt-2 pb-6 sm:px-6 lg:gap-4 lg:pt-[22px] lg:pr-7 lg:pb-8 lg:pl-3",
        narrow ? "max-w-[860px]" : "max-w-[1360px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** À côté du titre : statut, « En direct »… */
  aside?: ReactNode;
  /** Retour vers la page parente. */
  back?: { href: string; label: string };
  /** Boutons à droite du titre. */
  actions?: ReactNode;
  /** Le titre est déjà dans l'en-tête du téléphone (accueil). */
  titleInPhoneHeader?: boolean;
  /** Cloche des notifications du vendeur (ordinateur). */
  bell?: boolean;
};

export function PageHeader({ title, description, aside, back, actions, titleInPhoneHeader, bell = true }: PageHeaderProps) {
  return (
    <header className={cn("flex items-center justify-between gap-3 px-1 pb-1 lg:px-0 lg:pb-1.5", titleInPhoneHeader && "sr-only lg:not-sr-only lg:flex")}>
      <div className="flex min-w-0 items-center gap-3">
        {back ? (
          <Link href={back.href} aria-label={back.label} className={iconButtonClasses("size-11 lg:size-12")}>
            <ArrowLeft aria-hidden strokeWidth={2} />
          </Link>
        ) : null}
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[25px] leading-[1.2] font-semibold tracking-[-0.035em] text-balance lg:text-[29px]">{title}</h1>
            {aside}
          </div>
          {description ? <p className="text-sm text-pretty text-ink-muted lg:text-[15px]">{description}</p> : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        {bell ? <NotificationsBell className="max-lg:hidden" /> : null}
        {actions}
      </div>
    </header>
  );
}
