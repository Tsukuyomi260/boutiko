import { Button, type ButtonState } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";

type SaveBarProps = {
  /** Il reste des modifications à enregistrer. */
  dirty: boolean;
  state: ButtonState;
  error?: string;
  /** Enregistrement impossible pour l'instant (envoi d'image en cours). */
  disabled?: boolean;
  onSave: () => void;
  onReset: () => void;
};

/**
 * Modifications en attente : barre collée en bas de l'écran, tant qu'elles ne sont pas enregistrées.
 * Téléphone : elle prend la place de la navigation. Ordinateur : elle suit la colonne du formulaire.
 */
export function SaveBar({ dirty, state, error, disabled, onSave, onReset }: SaveBarProps) {
  if (!dirty && state === "idle") return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2.5 border-t border-line-strong bg-white px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] motion-safe:animate-rise sm:px-6 lg:sticky lg:bottom-4 lg:z-10 lg:rounded-[26px] lg:border lg:p-3">
      {error ? <FormAlert>{error}</FormAlert> : null}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-center text-sm font-medium text-ink-soft sm:pl-3 sm:text-left">
          {state === "success" ? "C'est enregistré" : "Modifications pas encore enregistrées"}
        </p>
        <div className="flex gap-2">
          {state === "success" ? null : (
            <Button variant="ghost" disabled={state !== "idle"} onClick={onReset} className="disabled:bg-transparent">
              Annuler
            </Button>
          )}
          <Button state={state} disabled={disabled} onClick={onSave} className="flex-1 sm:flex-none sm:px-7">
            Enregistrer
          </Button>
        </div>
      </div>
    </div>
  );
}
