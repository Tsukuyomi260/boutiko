import { CalendarCheck, FileText, PlayCircle, type LucideIcon } from "lucide-react";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import type { ProductType } from "@/lib/products";

export const TYPE_ICONS: Record<ProductType, LucideIcon> = {
  file: FileText,
  course: PlayCircle,
  service: CalendarCheck,
};

/** Image du produit, ou l'icône de son type. La taille se règle avec `className`. */
export function ProductThumb({ coverUrl, type, className }: { coverUrl: string | null; type: ProductType; className?: string }) {
  const Icon = TYPE_ICONS[type];
  return (
    <span className={cn("flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-tint text-brand", className)}>
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Icon aria-hidden className="size-[36%]" strokeWidth={1.6} />
      )}
    </span>
  );
}

/** Prix payé ; prix de base barré quand il y a une promotion. */
export function PriceLine({ base, promo, currency, className }: { base: number | null; promo: number | null; currency: string; className?: string }) {
  const hasPromo = promo != null && base != null && promo < base;
  const paid = hasPromo ? promo : (base ?? 0);
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2 text-base", className)}>
      <span className="font-semibold tracking-[-0.02em]">{paid ? formatMoney(paid, currency) : "Gratuit"}</span>
      {hasPromo ? <span className="text-[0.86em] text-ink-muted line-through">{formatMoney(base, currency)}</span> : null}
    </span>
  );
}

/** Service : message après paiement + lien de contact. */
export function ServiceFields({
  externalUrl,
  onExternalUrl,
  instructions,
  onInstructions,
  errors,
}: {
  externalUrl: string;
  onExternalUrl: (v: string) => void;
  instructions: string;
  onInstructions: (v: string) => void;
  errors?: { externalUrl?: string; instructions?: string };
}) {
  return (
    <>
      <TextArea
        label="Message affiché après le paiement"
        placeholder="Merci ! Écrivez-moi sur WhatsApp avec votre reçu pour choisir la date de votre séance."
        value={instructions}
        onChange={onInstructions}
        max={2000}
        rows={4}
        error={errors?.instructions}
      />
      <Field
        label="Lien de contact ou de réservation"
        optional
        type="url"
        inputMode="url"
        placeholder="https://wa.me/22990000000"
        value={externalUrl}
        onChange={(e) => onExternalUrl(e.target.value)}
        error={errors?.externalUrl}
        hint="WhatsApp, Calendly, Google Agenda… Affiché seulement après le paiement."
        autoCapitalize="none"
        spellCheck={false}
      />
    </>
  );
}
