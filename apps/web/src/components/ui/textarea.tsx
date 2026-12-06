"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

type TextAreaProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Limite de caractères, affichée en compteur. */
  max?: number;
  rows?: number;
  error?: string;
  hint?: string;
  className?: string;
  autoFocus?: boolean;
};

/** Zone de texte avec libellé, compteur et message d'erreur reliés. */
export function TextArea({ label, value, onChange, placeholder, max, rows = 4, error, hint, className, autoFocus }: TextAreaProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="w-full resize-none rounded-field border border-line-strong bg-white px-3 py-2.5 text-base leading-relaxed text-ink transition-colors placeholder:text-ink-muted hover:border-[#c9c9cd] focus:border-brand focus:outline-none focus-visible:outline-none aria-invalid:border-danger"
      />
      <div className="flex justify-between gap-3">
        {error ? (
          <span id={`${id}-error`} className="text-[13px] text-danger">
            {error}
          </span>
        ) : hint ? (
          <span id={`${id}-hint`} className="text-[13px] text-ink-muted">
            {hint}
          </span>
        ) : (
          <span />
        )}
        {max ? (
          <span className="shrink-0 text-xs text-ink-muted tabular-nums">
            {value.length}/{max}
          </span>
        ) : null}
      </div>
    </div>
  );
}
