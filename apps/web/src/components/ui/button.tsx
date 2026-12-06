import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
/** idle : normal · loading : points animés · success : coche qui se dessine. */
export type ButtonState = "idle" | "loading" | "success";

const base =
  "pressable relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold select-none " +
  "disabled:pointer-events-none disabled:bg-subtle disabled:text-ink-muted disabled:border-transparent " +
  "[&_svg]:size-[1.1em] [&_svg]:shrink-0 " +
  // Flèches qui avancent, « + » qui tourne : au survol (souris) et à l'appui (tactile).
  "hover:[&_.nudge]:translate-x-[3px] active:[&_.nudge]:translate-x-[3px] " +
  "hover:[&_.turn]:rotate-90 active:[&_.turn]:rotate-90 [&_.turn]:transition-transform [&_.turn]:duration-300";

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

/** Trois points qui ondulent : « on s'en occupe ». */
export function LoadingDots({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex items-center gap-[5px]", className)}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-[7px] rounded-full bg-current motion-safe:animate-dot"
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </span>
  );
}

/** Coche tracée d'un trait : « c'est fait ». */
export function DrawnCheck({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ width: size, height: size }}
    >
      <path d="M5 12.5 10 17.5 19.5 7" pathLength={1} strokeDasharray={1} className="motion-safe:animate-draw" />
    </svg>
  );
}

/** Contenu commun : le libellé s'efface vers le haut, l'état monte à sa place. */
function StatefulContent({ state, children }: { state: ButtonState; children: ReactNode }) {
  const busy = state !== "idle";
  return (
    <>
      <span
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-[opacity,transform] duration-200 ease-out",
          busy && "-translate-y-2 opacity-0",
        )}
      >
        {children}
      </span>
      {state === "loading" ? (
        <span className="absolute inset-0 flex items-center justify-center motion-safe:animate-rise">
          <LoadingDots />
        </span>
      ) : null}
      {state === "success" ? (
        <span className="absolute inset-0 flex items-center justify-center motion-safe:animate-rise">
          <DrawnCheck />
        </span>
      ) : null}
    </>
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; state?: ButtonState };

export function Button({ variant, size, className, type = "button", state = "idle", children, ...props }: ButtonProps) {
  const busy = state !== "idle";
  return (
    <button
      type={type}
      data-state={busy ? state : undefined}
      aria-busy={state === "loading" || undefined}
      aria-disabled={busy || undefined}
      className={buttonClasses({ variant, size, className: cn(busy && "pointer-events-none", className) })}
      {...props}
    >
      <StatefulContent state={state}>{children}</StatefulContent>
    </button>
  );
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
        "pressable inline-flex size-11 items-center justify-center rounded-field border border-line-strong bg-white text-ink hover:bg-sidebar [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}
