import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type SwitchProps = Omit<ComponentProps<"button">, "role" | "type" | "children"> & { checked: boolean };

/** Interrupteur oui / non. À placer dans un `<label>` avec son texte : toute la ligne devient cliquable. */
export function Switch({ checked, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={cn("pressable relative h-8 w-[54px] shrink-0 rounded-full transition-colors duration-200", checked ? "bg-brand" : "bg-ink-muted/70", className)}
      {...props}
    >
      <span aria-hidden className={cn("absolute top-1 left-1 size-6 rounded-full bg-white transition-transform duration-200 ease-out", checked && "translate-x-[22px]")} />
    </button>
  );
}
