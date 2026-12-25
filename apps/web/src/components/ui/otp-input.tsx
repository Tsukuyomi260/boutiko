"use client";

import type { Ref } from "react";
import { cn } from "@/lib/cn";

export type OtpStatus = "idle" | "pending" | "success" | "error";

type OtpInputProps = {
  id: string;
  length: number;
  value: string;
  onChange: (value: string) => void;
  status?: OtpStatus;
  /** Change à chaque nouvelle erreur pour rejouer la secousse. */
  errorKey?: number;
  inputRef?: Ref<HTMLInputElement>;
  describedBy?: string;
  disabled?: boolean;
};

/**
 * Saisie d'un code à N chiffres, affichée en cases.
 * Un seul vrai <input> (invisible, posé sur les cases) : le collage, le
 * remplissage automatique des SMS/e-mails et les lecteurs d'écran fonctionnent.
 *
 * Animations : chaque chiffre « pop » à la frappe ; code complet → vague sur
 * toutes les cases ; erreur → secousse. Coupées si « réduire les animations ».
 */
export function OtpInput({
  id,
  length,
  value,
  onChange,
  status = "idle",
  errorKey = 0,
  inputRef,
  describedBy,
  disabled,
}: OtpInputProps) {
  const complete = status === "pending" || status === "success";
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <div
        aria-hidden
        // La clé relance la secousse à chaque nouvelle erreur (le vrai champ, lui, n'est pas remonté : il garde le focus).
        key={status === "error" ? `error-${errorKey}` : "ok"}
        className={cn("grid gap-2", status === "error" && "motion-safe:animate-shake")}
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {Array.from({ length }, (_, i) => {
          const digit = value[i];
          const isActive = !complete && !disabled && i === activeIndex && value.length < length;
          return (
            <span
              key={i}
              className={cn(
                "relative flex h-[60px] items-center justify-center rounded-field border-[1.5px] border-field bg-white text-2xl font-semibold tabular-nums transition-colors duration-200 sm:h-[62px]",
                digit && "border-brand",
                isActive && "border-brand ring-4 ring-brand/14",
                complete && "border-brand bg-tint text-brand motion-safe:animate-wave",
                status === "error" && "border-danger bg-danger-bg text-danger ring-danger/14",
              )}
              style={complete ? { animationDelay: `${i * 45}ms` } : undefined}
            >
              {digit ? (
                // La clé (chiffre + position) remonte l'élément → l'animation rejoue.
                <span key={`${i}-${digit}`} className="motion-safe:animate-pop">
                  {digit}
                </span>
              ) : isActive ? (
                <span className="h-6 w-0.5 rounded-full bg-brand motion-safe:animate-caret" />
              ) : null}
            </span>
          );
        })}
      </div>

      <input
        ref={inputRef}
        id={id}
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        aria-invalid={status === "error" || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        // Invisible mais cliquable sur toute la largeur des cases.
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none selection:bg-transparent"
      />
    </div>
  );
}
