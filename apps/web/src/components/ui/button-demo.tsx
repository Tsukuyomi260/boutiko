"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/share-buttons";

/** Démo du système de design : appui → chargement → coche. */
export function ButtonStatesDemo() {
  const [state, setState] = useState<ButtonState>("idle");

  function run() {
    setState("loading");
    setTimeout(() => setState("success"), 1400);
    setTimeout(() => setState("idle"), 2800);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="lg" state={state} onClick={run}>
        Publier le produit
        <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
      </Button>
      <CopyButton value="https://studio-awa.boutiko.site/payer/guide-couture" label="Copier le lien" />
    </div>
  );
}
