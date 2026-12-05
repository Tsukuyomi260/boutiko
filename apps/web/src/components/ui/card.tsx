import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "outline" | "subtle" | "brand";

const variants: Record<Variant, string> = {
  outline: "border border-line bg-white",
  subtle: "bg-subtle",
  brand: "bg-brand text-white",
};

type CardProps = ComponentProps<"div"> & { variant?: Variant };

/** Carte plate : bordure ou fond gris, jamais d'ombre. */
export function Card({ variant = "outline", className, ...props }: CardProps) {
  return <div className={cn("rounded-card p-4", variants[variant], className)} {...props} />;
}

type CardHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Niveau de titre (h2 par défaut). */
  as?: "h2" | "h3";
};

export function CardHeader({ title, description, action, className, as: Heading = "h2" }: CardHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Heading className="text-base font-bold tracking-[-0.01em]">{title}</Heading>
        {description ? <p className="text-[13px] text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
