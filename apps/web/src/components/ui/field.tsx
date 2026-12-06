import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type InputProps = ComponentProps<"input"> & { invalid?: boolean };

export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        // 16 px minimum : évite le zoom automatique d'iOS au focus.
        "h-11 w-full min-w-0 rounded-field border border-line-strong bg-white px-3 text-base text-ink placeholder:text-ink-muted",
        "transition-colors hover:border-[#c9c9cd] focus:border-brand focus:outline-none focus-visible:outline-none",
        "aria-invalid:border-danger disabled:bg-subtle disabled:text-ink-muted",
        className,
      )}
      {...props}
    />
  );
}

type FieldProps = Omit<InputProps, "id" | "prefix"> & {
  label: string;
  /** Aide affichée sous le champ. */
  hint?: ReactNode;
  /** Message d'erreur en français simple : dire quoi faire, pas « format invalide ». */
  error?: string;
  /** Élément collé à gauche du champ, ex. « +229 ». */
  prefix?: ReactNode;
  /** Élément collé à droite du champ, ex. « F CFA ». */
  suffix?: ReactNode;
};

/** Champ complet : libellé + saisie + aide ou erreur, reliés pour l'accessibilité. */
export function Field({ label, hint, error, prefix, suffix, className, ...props }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {prefix || suffix ? (
        <div
          className={cn(
            "flex h-11 overflow-hidden rounded-field border border-line-strong bg-white transition-colors focus-within:border-brand",
            error && "border-danger focus-within:border-danger",
          )}
        >
          {prefix ? (
            <span className="flex items-center border-r border-line bg-sidebar px-3 text-base text-ink-soft">
              {prefix}
            </span>
          ) : null}
          <input
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-ink outline-none placeholder:text-ink-muted"
            {...props}
          />
          {suffix ? (
            <span className="flex shrink-0 items-center pr-3 text-[15px] font-medium text-ink-muted">{suffix}</span>
          ) : null}
        </div>
      ) : (
        <Input id={id} invalid={Boolean(error)} aria-describedby={describedBy} {...props} />
      )}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-ink-muted">
          {hint}
        </p>
      ) : null}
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
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-11 w-full appearance-none rounded-field border border-line-strong bg-white pr-10 pl-3 text-base text-ink",
            "transition-colors hover:border-[#c9c9cd] focus:border-brand focus:outline-none focus-visible:outline-none",
            "aria-invalid:border-danger",
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-ink-muted"
          strokeWidth={2}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
