"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { approvePayout, markPayoutPaid, rejectPayout } from "../actions";

/** Valider, marquer envoyé (avec la référence) ou refuser (avec le motif envoyé au vendeur). */
export function PayoutActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "paid" | "reject">("idle");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setMode("idle");
    setText("");
    router.refresh();
  }

  if (mode !== "idle") {
    return (
      <div className="flex w-full flex-col gap-2 sm:w-[300px]">
        <Input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={mode === "paid" ? "Référence de l'envoi (Money Fusion, SasPay…)" : "Motif du refus (envoyé au vendeur)"}
          aria-label={mode === "paid" ? "Référence de l'envoi" : "Motif du refus"}
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={mode === "paid" ? "primary" : "danger"}
            disabled={busy}
            onClick={() => void run(() => (mode === "paid" ? markPayoutPaid(id, text) : rejectPayout(id, text)))}
          >
            {mode === "paid" ? "Confirmer l'envoi" : "Refuser"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>
            Annuler
          </Button>
        </div>
        {error ? <span className="text-xs text-danger">{error}</span> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {status === "requested" ? (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run(() => approvePayout(id))}>
            Valider
          </Button>
        ) : null}
        <Button size="sm" disabled={busy} onClick={() => setMode("paid")}>
          Marquer envoyé
        </Button>
        <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-bg" disabled={busy} onClick={() => setMode("reject")}>
          Refuser
        </Button>
      </div>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
