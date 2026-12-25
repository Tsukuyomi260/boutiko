"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import { LabelText } from "./field";

type TextAreaProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Ajoute « (facultatif) » au libellé. */
  optional?: boolean;
  /** Limite de caractères ; le compteur apparaît quand on s'en approche. */
  max?: number;
  rows?: number;
  error?: string;
  hint?: string;
  className?: string;
  autoFocus?: boolean;
};

/** Zone de texte avec libellé, compteur et message d'erreur reliés. */
export function TextArea({ label, value, onChange, placeholder, optional, max, rows = 4, error, hint, className, autoFocus }: TextAreaProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          <LabelText optional={optional}>{label}</LabelText>
        </label>
        {max && value.length > max * 0.6 ? (
          <span className="shrink-0 text-[13px] text-ink-muted">
            {value.length} / {max}
          </span>
        ) : null}
      </div>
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
        className="w-full resize-none rounded-field border-[1.5px] border-field bg-white px-[18px] py-3.5 text-base leading-relaxed text-ink transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-ink-muted focus:border-brand focus:ring-4 focus:ring-brand/14 focus-visible:outline-none aria-invalid:border-danger aria-invalid:focus:ring-danger/14"
      />
      {error ? (
        <p id={`${id}-error`} className="text-[13.5px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13.5px] text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
