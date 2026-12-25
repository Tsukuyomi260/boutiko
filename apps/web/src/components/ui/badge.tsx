import { Ban, Check, CircleDashed, Clock, Send, Undo2, X, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import type { PayoutStatus } from "@/lib/payouts";

type Tone = "success" | "warning" | "danger" | "neutral" | "accent" | "brand";

const tones: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-subtle text-ink-soft",
  accent: "bg-accent text-accent-ink",
  brand: "bg-tint text-brand",
};

type BadgeProps = ComponentProps<"span"> & { tone?: Tone; icon?: LucideIcon };

/** Pastille d'état : un mot, et une icône quand la couleur porte un sens. */
export function Badge({ tone = "neutral", icon: Icon, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-[26px] shrink-0 items-center gap-[5px] rounded-full px-2.5 text-[12.5px] leading-none font-semibold whitespace-nowrap",
        Icon && "pl-2",
        tones[tone],
        className,
      )}
      {...props}
    >
      {Icon ? <Icon aria-hidden className="size-[13px]" strokeWidth={2.6} /> : null}
      {children}
    </span>
  );
}

/** Statuts de commande → libellé, ton et icône. */
export const ORDER_STATUS = {
  paid: { label: "Payée", tone: "success", icon: Check },
  pending: { label: "En attente", tone: "warning", icon: Clock },
  failed: { label: "Échouée", tone: "danger", icon: X },
  canceled: { label: "Annulée", tone: "neutral", icon: Ban },
  refunded: { label: "Remboursée", tone: "neutral", icon: Undo2 },
  abandoned: { label: "Non finalisée", tone: "neutral", icon: CircleDashed },
} as const satisfies Record<string, { label: string; tone: Tone; icon: LucideIcon }>;

export type OrderStatus = keyof typeof ORDER_STATUS;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, tone, icon } = ORDER_STATUS[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}

/** Statuts de retrait, avec les mots du vendeur. */
export const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  requested: { label: "En vérification", tone: "warning", icon: Clock },
  approved: { label: "Validé", tone: "brand", icon: Check },
  processing: { label: "Envoi en cours", tone: "brand", icon: Send },
  paid: { label: "Envoyé", tone: "success", icon: Check },
  rejected: { label: "Refusé", tone: "danger", icon: X },
  canceled: { label: "Annulé", tone: "neutral", icon: Ban },
};

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const { label, tone, icon } = PAYOUT_STATUS[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}

const STATUS_TEXT: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  neutral: "text-ink-muted",
  accent: "text-accent-ink",
  brand: "text-brand",
};

/** Le même statut en simple texte, pour les listes serrées du téléphone. */
export function OrderStatusText({ status, className }: { status: OrderStatus; className?: string }) {
  const { label, tone } = ORDER_STATUS[status];
  return <span className={cn("text-[12.5px] font-semibold whitespace-nowrap", STATUS_TEXT[tone], className)}>{label}</span>;
}

/** Commande restée « en attente » plus de 30 min : l'acheteur n'a pas validé, on l'affiche comme non finalisée. */
export function displayOrderStatus(status: Exclude<OrderStatus, "abandoned">, createdAt: string, now = Date.now()): OrderStatus {
  return status === "pending" && now - Date.parse(createdAt) > 30 * 60_000 ? "abandoned" : status;
}
