import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** En-tête des sous-pages de Paramètres : retour à la vue d'ensemble. */
export function SettingsHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex items-start gap-2">
      <Link
        href="/dashboard/parametres"
        aria-label="Retour aux paramètres"
        className="pressable -ml-2 flex size-11 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
      </Link>
      <div className="flex min-w-0 flex-col gap-0.5 pt-1.5">
        <h1 className="text-[20px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
      </div>
    </div>
  );
}
