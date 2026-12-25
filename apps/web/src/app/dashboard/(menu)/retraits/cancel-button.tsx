"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { cancelPayout } from "./actions";

/** Annuler une demande pas encore traitée, après confirmation. */
export function CancelPayoutButton({ id, amount }: { id: string; amount: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  // Une demande annulée n'a plus ce bouton : la fenêtre se ferme toute seule quand la page à jour s'affiche.
  const [busy, startCancel] = useTransition();

  function cancel() {
    setError(null);
    startCancel(async () => {
      const res = await cancelPayout(id).catch(() => null);
      if (!res?.ok) startCancel(() => setError(res?.error.message ?? "Pas de connexion. Réessayez."));
    });
  }

  return (
    <>
      <button type="button" onClick={() => sheet.current?.showModal()} className="pressable -my-2 -ml-2 flex h-11 w-fit items-center rounded-full px-2 text-sm font-semibold text-ink-soft hover:text-danger">
        Annuler la demande
      </button>
      <Sheet ref={sheet} title="Annuler ce retrait&nbsp;?" onClose={() => setError(null)}>
        <SheetText>{amount} reviennent tout de suite sur votre solde disponible.</SheetText>
        {error ? <FormAlert>{error}</FormAlert> : null}
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button variant="danger" size="lg" state={busy ? "loading" : "idle"} onClick={cancel} className="sm:flex-1">
            Annuler le retrait
          </Button>
          <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()} className="sm:flex-1">
            Garder la demande
          </Button>
        </div>
      </Sheet>
    </>
  );
}
