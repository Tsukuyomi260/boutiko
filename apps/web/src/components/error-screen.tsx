"use client";

import { useEffect, useTransition } from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

type ErrorScreenProps = { error: unknown; retry: () => void; className?: string };

/** Page qui n'a pas pu se charger (coupure, service en panne) : on propose de réessayer. */
export function ErrorScreen({ error, retry, className }: ErrorScreenProps) {
  const [busy, startRetry] = useTransition();
  useEffect(() => console.error(error), [error]);
  return (
    <EmptyState
      icon={CloudOff}
      title="Cette page ne s'est pas chargée"
      titleAs="h1"
      action={
        <Button state={busy ? "loading" : "idle"} onClick={() => startRetry(() => retry())}>
          Réessayer
        </Button>
      }
      className={className}
    >
      Vérifiez votre connexion, puis réessayez. Rien n&apos;est perdu.
    </EmptyState>
  );
}
