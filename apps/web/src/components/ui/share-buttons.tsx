"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Size = "sm" | "md" | "lg";

/** Copie un lien (ou un code) ; la coche se dessine pendant 2 s. */
export function CopyButton({
  value,
  label = "Copier",
  ariaLabel,
  copied = "Lien copié",
  size = "md",
  variant = "secondary",
  compact,
  className,
  onDone,
}: {
  value: string;
  /** Petit téléphone (moins de 380 px) : l'icône seule. Prévoir `ariaLabel`. */
  compact?: boolean;
  /** Appelé après la copie. */
  onDone?: () => void;
  label?: string;
  /** Si le texte du bouton ne suffit pas à dire ce qu'il fait. */
  ariaLabel?: string;
  /** Annoncé après la copie aux lecteurs d'écran. */
  copied?: string;
  size?: Size;
  variant?: "primary" | "secondary" | "ghost" | "accent";
  className?: string;
}) {
  const [state, setState] = useState<ButtonState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Ancien navigateur : sélection manuelle via un champ temporaire.
      const input = document.createElement("textarea");
      input.value = value;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setState("success");
    onDone?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1800);
  }

  return (
    <Button variant={variant} size={size} state={state} onClick={() => void copy()} aria-label={ariaLabel} className={cn(className, compact && "max-[379px]:w-10 max-[379px]:px-0")}>
      <Copy aria-hidden strokeWidth={2} />
      {compact ? <span className="max-[379px]:hidden">{label}</span> : label}
      <span className="sr-only" aria-live="polite">
        {state === "success" ? copied : ""}
      </span>
    </Button>
  );
}

/** Partage natif du téléphone ; sinon WhatsApp. */
export function ShareButton({
  url,
  text,
  label = "Partager",
  size = "md",
  className,
  onDone,
}: {
  url: string;
  text: string;
  /** Appelé une fois le partage fait (pas s'il est annulé). */
  onDone?: () => void;
  label?: string;
  size?: Size;
  className?: string;
}) {
  async function share() {
    if (await shareLink(url, text)) onDone?.();
  }

  return (
    <Button variant="secondary" size={size} onClick={() => void share()} className={cn(className)}>
      <Share2 aria-hidden strokeWidth={2} />
      {label}
    </Button>
  );
}

/**
 * Partage natif du téléphone, sinon WhatsApp.
 * Renvoie false si l'utilisateur a annulé.
 */
export async function shareLink(url: string, text: string): Promise<boolean> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text, url });
      return true;
    } catch (e) {
      if ((e as Error).name === "AbortError") return false;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener,noreferrer");
  return true;
}
