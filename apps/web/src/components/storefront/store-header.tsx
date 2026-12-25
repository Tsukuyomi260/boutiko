import Link from "next/link";
import { Lock } from "lucide-react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { cn } from "@/lib/cn";
import { VerifiedBadge } from "./verified-badge";

type StoreHeaderProps = {
  store: { name: string; logoUrl: string | null; accentColor: string };
  /** Accueil de la boutique. Absent dans l'aperçu du vendeur. */
  href?: string;
  /** Sur téléphone, l'en-tête prend la teinte de la couverture (`--tone`) et se fond avec elle. */
  tinted?: boolean;
};

/**
 * En-tête des pages d'une boutique, sauf l'accueil (qui la présente en grand).
 * Les tailles suivent la largeur du conteneur (`@…`) : le même sert à l'aperçu du vendeur.
 */
export function StoreHeader({ store, href, tinted }: StoreHeaderProps) {
  const name = (
    <>
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={38} className={cn(tinted && "@max-4xl:border-white/20")} />
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-base font-semibold tracking-[-0.022em] @4xl:text-[17px]">{store.name}</span>
        <VerifiedBadge size={17} className="shrink-0" />
      </span>
    </>
  );
  const cls = "flex h-full max-w-full min-w-0 items-center gap-2.5";
  return (
    <header className={cn(tinted && "@max-4xl:bg-(--tone) @max-4xl:text-white @max-4xl:[--badge-check:var(--tone)] @max-4xl:[--badge:#fff]")}>
      {/* Un nom long passe avant « Paiement sécurisé », qui glisse alors sous l'en-tête. */}
      <div className="mx-auto flex h-[60px] w-full max-w-[1128px] flex-wrap items-center justify-between gap-x-3 overflow-hidden px-4 @4xl:h-[84px] @4xl:px-6">
        {href ? (
          <Link href={href} className={cn("pressable rounded-[14px] focus-visible:-outline-offset-2", cls)}>
            {name}
          </Link>
        ) : (
          <span className={cls}>{name}</span>
        )}
        <span className="flex shrink-0 items-center gap-1.5 text-[13px] @max-4xl:opacity-70 @4xl:h-10 @4xl:gap-2 @4xl:rounded-full @4xl:border @4xl:border-line-strong @4xl:bg-white @4xl:pr-4 @4xl:pl-3.5 @4xl:text-sm @4xl:text-ink-soft">
          <Lock aria-hidden className="size-[14px] @4xl:size-4" strokeWidth={2.1} />
          <span className="@max-xs:sr-only">Paiement sécurisé</span>
        </span>
      </div>
    </header>
  );
}
