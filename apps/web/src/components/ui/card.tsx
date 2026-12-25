import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "outline" | "subtle" | "brand";

const variants: Record<Variant, string> = {
  outline: "border border-line-strong bg-white",
  subtle: "bg-subtle",
  brand: "bg-brand text-white",
};

type CardProps = Omit<ComponentProps<"section">, "ref"> & { variant?: Variant; as?: "section" | "div" | "article" };

/** Carte plate et très arrondie, posée sur le fond teinté. Jamais d'ombre. */
export function Card({ variant = "outline", as: Tag = "div", className, ...props }: CardProps) {
  return <Tag className={cn("rounded-card p-[18px] lg:rounded-[26px] lg:p-6", variants[variant], className)} {...props} />;
}

type CardHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Pour relier une section à son titre (aria-labelledby). */
  id?: string;
  /** Niveau de titre (h2 par défaut). */
  as?: "h2" | "h3";
};

export function CardHeader({ title, description, action, className, id, as: Heading = "h2" }: CardHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Heading id={id} className="text-[17px] leading-snug font-semibold tracking-[-0.02em] lg:text-lg">
          {title}
        </Heading>
        {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
