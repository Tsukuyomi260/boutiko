"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { callAction } from "@/lib/call-action";
import type { AdminResult } from "./actions";

type ConfirmProps = {
  /** Ce qui va se passer. */
  children: ReactNode;
  /** Bouton qui agit. */
  yes: string;
  /** Bouton qui ne change rien. */
  no: string;
  danger?: boolean;
  action: () => Promise<AdminResult>;
  onDone: () => void;
  onCancel: () => void;
};

/** Confirmation sur place, dans une fenêtre déjà ouverte. */
export function Confirm({ children, yes, no, danger, action, onDone, onCancel }: ConfirmProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, startSaving] = useTransition();

  function run() {
    setError(null);
    startSaving(async () => {
      const res = await callAction(action());
      if (res.ok) onDone();
      else startSaving(() => setError(res.error));
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-canvas p-4 motion-safe:animate-fade-in">
      <p className="px-0.5 text-[15px] text-pretty text-ink-soft">{children}</p>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
        <Button variant={danger ? "danger" : "primary"} state={busy ? "loading" : "idle"} onClick={run} className="sm:flex-1">
          {yes}
        </Button>
        {/* Le clavier reprend ici : le bouton touché vient de disparaître. */}
        <Button autoFocus variant="secondary" onClick={onCancel} className="sm:flex-1">
          {no}
        </Button>
      </div>
    </section>
  );
}
