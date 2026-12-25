"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode, type RefObject } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { useErrorFocus } from "@/lib/use-error-focus";
import { approvePayout, markPayoutPaid, rejectPayout, type AdminResult } from "../actions";

type PayoutActionsProps = {
  id: string;
  /** Validé : il ne reste qu'à envoyer l'argent. */
  approved: boolean;
  amount: string;
  /** « Awa Koné, +229 01 97 00 00 00 » */
  account: string;
};

/** Valider, puis marquer envoyé avec la référence ; ou refuser avec un motif. */
export function PayoutActions({ id, approved, amount, account }: PayoutActionsProps) {
  const paid = useRef<HTMLDialogElement>(null);
  const refused = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startApproving] = useTransition();

  function approve() {
    setError(null);
    startApproving(async () => {
      const res = await callAction(approvePayout(id));
      if (!res.ok) startApproving(() => setError(res.error));
    });
  }

  return (
    <div className="mt-auto flex flex-col gap-3">
      {error ? <FormAlert>{error}</FormAlert> : null}
      <div className="flex gap-2.5">
        {approved ? (
          <Button onClick={() => paid.current?.showModal()} className="flex-1 px-4">
            <Check aria-hidden strokeWidth={2.4} />
            Marquer envoyé
          </Button>
        ) : (
          <Button state={busy ? "loading" : "idle"} onClick={approve} className="flex-1">
            Valider
          </Button>
        )}
        <Button variant="secondary" disabled={busy} onClick={() => refused.current?.showModal()} className="flex-1 px-4 text-danger hover:bg-danger-bg">
          Refuser
        </Button>
      </div>

      <AskSheet
        ref={paid}
        title="Argent envoyé&nbsp;?"
        text={
          <>
            {amount} vers {account}. Une fois confirmé, le retrait est clos&nbsp;: on ne peut plus revenir en arrière.
          </>
        }
        missing="Recopiez la référence du transfert."
        submit="Confirmer l'envoi"
        keep="Pas encore"
        send={(reference) => markPayoutPaid(id, reference)}
      >
        {({ value, onChange, error }) => (
          <Field
            label="Référence du transfert"
            hint="Donnée par Money Fusion, SasPay ou l'opérateur. Elle reste dans l'historique."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            error={error}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        )}
      </AskSheet>

      <AskSheet
        ref={refused}
        title="Refuser ce retrait&nbsp;?"
        text={<>{amount} reviennent sur le solde du vendeur. Il pourra faire une autre demande.</>}
        missing="Écrivez le motif du refus."
        submit="Refuser le retrait"
        keep="Garder la demande"
        danger
        send={(reason) => rejectPayout(id, reason)}
      >
        {({ value, onChange, error }) => (
          <div className="flex flex-col gap-3">
            <TextArea label="Motif, lu par le vendeur" value={value} onChange={onChange} max={300} rows={3} error={error} />
            <div role="group" aria-label="Motifs fréquents" className="flex flex-wrap gap-1.5">
              {REASONS.map((reason) => (
                <button key={reason} type="button" onClick={() => onChange(reason)} className="pressable min-h-10 rounded-[20px] border border-line-strong bg-white px-3.5 py-2 text-left text-sm font-medium text-ink-soft hover:bg-line hover:text-ink">
                  {reason}
                </button>
              ))}
            </div>
          </div>
        )}
      </AskSheet>
    </div>
  );
}

const REASONS = ["Le nom ne correspond pas à ce numéro.", "Ce numéro ne reçoit pas d'argent.", "Numéro incorrect."];

type AskSheetProps = {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  text: ReactNode;
  /** Message quand rien n'est écrit. */
  missing: string;
  submit: string;
  /** Bouton pour fermer sans rien faire. */
  keep: string;
  danger?: boolean;
  send: (value: string) => Promise<AdminResult>;
  children: (field: { value: string; onChange: (value: string) => void; error?: string }) => ReactNode;
};

/** Fenêtre qui demande une référence ou un motif avant d'agir. */
function AskSheet({ ref, title, text, missing, submit, keep, danger, send, children }: AskSheetProps) {
  const form = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<{ message: string; field?: boolean }>();
  // Réussi : le retrait quitte la liste avec la page à jour, et la fenêtre avec lui.
  const [busy, startSending] = useTransition();
  useErrorFocus(form, error);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (value.trim().length < 3) return setError({ message: missing, field: true });
    setError(undefined);
    startSending(async () => {
      const res = await callAction(send(value));
      if (!res.ok) startSending(() => setError({ message: res.error }));
    });
  }

  return (
    <Sheet ref={ref} title={title} onClose={() => setError(undefined)}>
      <SheetText>{text}</SheetText>
      <form ref={form} onSubmit={onSubmit} noValidate className="flex flex-col gap-4 sm:gap-5">
        {children({
          value,
          onChange: (v) => {
            setValue(v);
            setError(undefined);
          },
          error: error?.field ? error.message : undefined,
        })}
        {error && !error.field ? <FormAlert>{error.message}</FormAlert> : null}
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button type="submit" variant={danger ? "danger" : "primary"} size="lg" state={busy ? "loading" : "idle"} className="sm:flex-1">
            {submit}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => ref.current?.close()} className="sm:flex-1">
            {keep}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
