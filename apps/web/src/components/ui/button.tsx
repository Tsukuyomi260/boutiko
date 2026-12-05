import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors " +
  "disabled:pointer-events-none disabled:bg-subtle disabled:text-ink-muted disabled:border-transparent " +
  "[&_svg]:size-[1.1em] [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-hover",
  accent: "bg-accent text-accent-ink hover:bg-[#05c493]",
  secondary: "border border-line-strong bg-white text-ink hover:border-[#c9c9cd] hover:bg-sidebar",
  ghost: "text-ink-soft hover:bg-subtle hover:text-ink",
  danger: "bg-danger text-white hover:bg-[#912018]",
};

// Hauteurs ≥ 44 px pour md/lg : cibles tactiles confortables sur mobile.
const sizes: Record<Size, string> = {
  sm: "h-9 rounded-[8px] px-3 text-[13px]",
  md: "h-11 rounded-field px-4 text-sm",
  lg: "h-[52px] rounded-[12px] px-5 text-[15px]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

/** Lien qui a l'apparence d'un bouton (navigation). */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}

type IconButtonProps = ComponentProps<"button"> & { label: string };

/** Bouton icône seule : `label` est obligatoire pour les lecteurs d'écran. */
export function IconButton({ label, className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-field border border-line-strong bg-white text-ink transition-colors hover:bg-sidebar [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}
