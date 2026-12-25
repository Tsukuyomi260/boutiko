"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { Share2, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { shareLink } from "@/components/ui/share-buttons";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { deletePromo, setPromoActive } from "./actions";

/** Met un code en pause, ou le remet en route. Répond au doigt tout de suite, sans attendre le réseau. */
export function PromoSwitch({ id, code, active }: { id: string; code: string; active: boolean }) {
  const [on, setOn] = useOptimistic(active);
  const [failed, setFailed] = useState(false);
  const [, startSaving] = useTransition();

  function toggle() {
    setFailed(false);
    startSaving(async () => {
      setOn(!on);
      const res = await callAction(setPromoActive(id, !on));
      if (!res.ok) startSaving(() => setFailed(true));
    });
  }

  return (
    // Largeur fixe : le tableau ne bouge pas quand « Actif » devient « En pause ».
    <div className="flex flex-col xl:min-w-[126px]">
      <label className={cn("flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm font-semibold whitespace-nowrap", !on && "text-ink-muted")}>
        <Switch checked={on} onClick={toggle} aria-label={`Code ${code} actif`} />
        {on ? "Actif" : "En pause"}
      </label>
      {failed ? (
        <span role="alert" className="text-[12.5px] font-medium text-danger">
          Pas enregistré. Réessayez.
        </span>
      ) : null}
    </div>
  );
}

/** Message prêt à envoyer : la réduction, le code et le lien. */
export function SharePromo({ code, url, text, iconOnly }: { code: string; url: string; text: string; iconOnly?: boolean }) {
  const share = () => void shareLink(url, text);
  if (iconOnly) {
    return (
      <IconButton label={`Partager ${code}`} onClick={share} className="size-11">
        <Share2 aria-hidden strokeWidth={2} />
      </IconButton>
    );
  }
  return (
    <Button variant="soft" onClick={share} aria-label={`Partager ${code}`} className="h-11 px-[18px] text-sm">
      <Share2 aria-hidden strokeWidth={2} />
      Partager
    </Button>
  );
}

/** Supprimer un code, après confirmation. */
export function DeletePromo({ id, code }: { id: string; code: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  // Le code supprimé quitte la liste avec la page à jour : la fenêtre se ferme avec lui.
  const [busy, startDeleting] = useTransition();

  function remove() {
    setError(null);
    startDeleting(async () => {
      const res = await callAction(deletePromo(id));
      if (!res.ok) startDeleting(() => setError(res.error));
    });
  }

  return (
    <>
      <IconButton label={`Supprimer ${code}`} onClick={() => sheet.current?.showModal()} className="size-11 text-ink-muted hover:text-danger">
        <Trash2 aria-hidden strokeWidth={2} />
      </IconButton>
      <Sheet ref={sheet} title={`Supprimer ${code} ?`} onClose={() => setError(null)}>
        <SheetText>Vos clients ne pourront plus l&apos;utiliser. Les ventes déjà faites ne changent pas.</SheetText>
        {error ? <FormAlert>{error}</FormAlert> : null}
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button variant="danger" size="lg" state={busy ? "loading" : "idle"} onClick={remove} className="sm:flex-1">
            Supprimer
          </Button>
          <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()} className="sm:flex-1">
            Garder le code
          </Button>
        </div>
      </Sheet>
    </>
  );
}
