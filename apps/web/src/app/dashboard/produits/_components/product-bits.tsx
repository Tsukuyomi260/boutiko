import { CalendarCheck, FileText, PlayCircle, type LucideIcon } from "lucide-react";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/format";
import type { ProductType } from "@/lib/products";

export const TYPE_ICONS: Record<ProductType, LucideIcon> = {
  file: FileText,
  course: PlayCircle,
  service: CalendarCheck,
};

/** Prix payé en vert ; prix de base barré quand il y a une promotion. */
export function PriceLine({ base, promo, currency }: { base: number | null; promo: number | null; currency: string }) {
  const hasPromo = promo != null && base != null && promo < base;
  const paid = hasPromo ? promo : (base ?? 0);
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-[15px] font-bold text-brand tabular-nums">{paid ? formatMoney(paid, currency) : "Gratuit"}</span>
      {hasPromo ? <span className="text-[13px] text-ink-muted tabular-nums line-through">{formatMoney(base, currency)}</span> : null}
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
        label="Message envoyé à l'acheteur"
        placeholder="Merci ! Écrivez-moi sur WhatsApp avec votre reçu pour choisir la date de votre séance."
        value={instructions}
        onChange={onInstructions}
        max={2000}
        rows={4}
        error={errors?.instructions}
      />
      <Field
        label="Lien de contact ou de réservation (facultatif)"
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
