import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ChoiceProps = Omit<ComponentProps<"input">, "type"> & { children: ReactNode; invalid?: boolean };

/**
 * Une option à choisir : toute la carte est cliquable. Un vrai bouton radio est caché dedans,
 * pour le clavier et les lecteurs d'écran. Mettre le même `name` à toutes les options du groupe.
 */
export function Choice({ children, invalid, checked, className, ...props }: ChoiceProps) {
  return (
    <label
      className={cn(
        "pressable relative flex cursor-pointer items-center rounded-field border-[1.5px] has-focus-visible:ring-4 has-focus-visible:ring-brand/14",
        checked ? "border-brand bg-tint" : cn("bg-white hover:border-brand", invalid ? "border-danger" : "border-field"),
        className,
      )}
    >
      <input type="radio" checked={checked} data-invalid={invalid || undefined} className="sr-only" {...props} />
      {children}
    </label>
  );
}

/** Rond d'une option : vide, ou plein avec une coche. */
export function ChoiceMark({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]", checked ? "border-brand bg-brand text-white" : "border-field bg-white", className)}
    >
      {checked ? <Check className="size-[13px]" strokeWidth={3.2} /> : null}
    </span>
  );
}
