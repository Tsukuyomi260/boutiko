"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Size = "sm" | "md" | "lg";

/** Copie un lien ; la coche se dessine pendant 2 s. */
export function CopyButton({
  value,
  label = "Copier",
  size = "md",
  variant = "secondary",
  className,
}: {
  value: string;
  label?: string;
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
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1800);
  }

  return (
    <Button variant={variant} size={size} state={state} onClick={() => void copy()} className={className}>
      <Copy aria-hidden strokeWidth={2} />
      {label}
      <span className="sr-only" aria-live="polite">
        {state === "success" ? "Lien copié" : ""}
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
}: {
  url: string;
  text: string;
  label?: string;
  size?: Size;
  className?: string;
}) {
  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <Button variant="secondary" size={size} onClick={() => void share()} className={cn(className)}>
      <Share2 aria-hidden strokeWidth={2} />
      {label}
    </Button>
  );
}
