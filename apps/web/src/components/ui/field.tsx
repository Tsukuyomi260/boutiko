import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Cadre commun des champs : 54 px, bordure franche, halo de marque au focus. */
const box =
  "rounded-field border-[1.5px] border-field bg-white text-ink transition-[border-color,box-shadow] duration-150";

type InputProps = ComponentProps<"input"> & { invalid?: boolean };

/** Champ seul, sans libellé visible : penser à `aria-label`. */
export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        box,
        // 16 px minimum : évite le zoom automatique d'iOS au focus.
        "h-[54px] w-full min-w-0 px-[18px] text-base placeholder:text-ink-muted",
        "outline-none focus:border-brand focus:ring-4 focus:ring-brand/14 focus-visible:outline-none",
        "aria-invalid:border-danger aria-invalid:focus:ring-danger/14 disabled:bg-subtle disabled:text-ink-muted",
        className,
      )}
      {...props}
    />
  );
}

/** Texte d'un libellé, suivi de « (facultatif) » quand le champ peut rester vide. */
export function LabelText({ children, optional }: { children: ReactNode; optional?: boolean }) {
  return (
    <>
      {children}
      {optional ? <span className="font-normal text-ink-muted"> (facultatif)</span> : null}
    </>
  );
}

/** Aide ou message d'erreur sous un champ. */
function FieldNote({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error)
    return (
      <p id={`${id}-error`} role="alert" className="text-[13.5px] font-medium text-danger">
        {error}
      </p>
    );
  return hint ? (
    <p id={`${id}-hint`} className="text-[13.5px] text-ink-muted">
      {hint}
    </p>
  ) : null;
}

type FieldProps = Omit<InputProps, "id" | "prefix"> & {
  label: ReactNode;
  /** Ajoute « (facultatif) » au libellé. */
  optional?: boolean;
  /** Aide affichée sous le champ. */
  hint?: ReactNode;
  /** Message d'erreur en français simple : dire quoi faire, pas « format invalide ». */
  error?: string;
  /** Icône au début du champ. */
  icon?: ReactNode;
  /** Texte collé à gauche de la saisie, ex. « +229 ». */
  prefix?: ReactNode;
  /** Texte collé à droite de la saisie, ex. « F CFA ». */
  suffix?: ReactNode;
};

/** Champ complet : libellé + saisie + aide ou erreur, reliés pour l'accessibilité. */
export function Field({ label, optional, hint, error, icon, prefix, suffix, className, ...props }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        <LabelText optional={optional}>{label}</LabelText>
      </label>
      {/* Un clic n'importe où dans le cadre place le curseur dans le champ. */}
      <label
        htmlFor={id}
        className={cn(
          box,
          "group/box flex h-[54px] cursor-text items-center gap-3 px-[18px] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/14",
          error && "border-danger focus-within:border-danger focus-within:ring-danger/14",
        )}
      >
        {icon ? (
          <span aria-hidden className={cn("transition-colors [&_svg]:size-5", error ? "text-danger" : "text-ink-muted group-focus-within/box:text-brand")}>
            {icon}
          </span>
        ) : null}
        {prefix ? <span className="shrink-0 text-base text-ink-muted">{prefix}</span> : null}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none disabled:text-ink-muted"
          {...props}
        />
        {suffix ? <span className="shrink-0 text-[15px] font-medium text-ink-muted">{suffix}</span> : null}
      </label>
      <FieldNote id={id} error={error} hint={hint} />
    </div>
  );
}

type SelectFieldProps = Omit<ComponentProps<"select">, "id"> & {
  label: string;
  hint?: ReactNode;
  error?: string;
};

/** Liste déroulante native : la plus rapide et la plus lisible sur téléphone. */
export function SelectField({ label, hint, error, className, children, ...props }: SelectFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            box,
            "h-[54px] w-full appearance-none pr-12 pl-[18px] text-base",
            "outline-none focus:border-brand focus:ring-4 focus:ring-brand/14 focus-visible:outline-none",
            "aria-invalid:border-danger aria-invalid:focus:ring-danger/14",
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink-muted"
          strokeWidth={2}
        />
      </div>
      <FieldNote id={id} error={error} hint={hint} />
    </div>
  );
}
