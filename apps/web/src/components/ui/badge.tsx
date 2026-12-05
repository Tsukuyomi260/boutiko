import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Tone = "success" | "warning" | "danger" | "neutral" | "accent";

const tones: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-subtle text-ink-soft",
  accent: "bg-accent text-accent-ink",
};

type BadgeProps = ComponentProps<"span"> & { tone?: Tone; dot?: boolean };

export function Badge({ tone = "neutral", dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** Statuts de commande → libellé + ton. */
export const ORDER_STATUS = {
  paid: { label: "Payée", tone: "success" },
  pending: { label: "En attente", tone: "warning" },
  failed: { label: "Échouée", tone: "danger" },
  canceled: { label: "Annulée", tone: "neutral" },
  refunded: { label: "Remboursée", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;

export type OrderStatus = keyof typeof ORDER_STATUS;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, tone } = ORDER_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
