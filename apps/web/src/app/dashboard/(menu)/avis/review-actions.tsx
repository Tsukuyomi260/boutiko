"use client";

import { useRef, useState, useTransition } from "react";
import { Eye, EyeOff, MessageCircleReply, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { plural } from "@/lib/format";
import { REVIEW_MAX } from "@/lib/reviews";
import { askReviews, replyToReview, setReviewHidden } from "./actions";

/** Répondre à un avis, sous les yeux de tous les visiteurs. */
export function ReplyButton({ id, author, comment, reply }: { id: string; author: string; comment: string; reply: string | null }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(reply ?? "");
  const [error, setError] = useState<string>();
  const [busy, startSaving] = useTransition();

  function save() {
    setError(undefined);
    startSaving(async () => {
      const res = await callAction(replyToReview(id, text));
      if (res.ok) sheet.current?.close();
      else setError(res.error);
    });
  }

  return (
    <>
      <Button
        variant="soft"
        size="sm"
        onClick={() => {
          // La dernière version publiée, même si la fenêtre avait été fermée en cours de frappe.
          setText(reply ?? "");
          setError(undefined);
          sheet.current?.showModal();
        }}
      >
        <MessageCircleReply aria-hidden strokeWidth={2} />
        {reply ? "Modifier la réponse" : "Répondre"}
      </Button>
      <Sheet ref={sheet} title={`Répondre à ${author}`}>
        <p className="line-clamp-4 rounded-[18px] bg-subtle px-4 py-3 text-[14.5px] wrap-anywhere whitespace-pre-line text-ink-soft">{comment}</p>
        <TextArea
          label="Votre réponse"
          value={text}
          onChange={setText}
          max={REVIEW_MAX}
          placeholder="Merci pour votre retour…"
          hint={reply ? "Visible par tous, sous l'avis. Videz le texte pour la retirer." : "Visible par tous, sous l'avis."}
        />
        {error ? <FormAlert>{error}</FormAlert> : null}
        <Button size="lg" state={busy ? "loading" : "idle"} disabled={!reply && !text.trim()} onClick={save}>
          {reply && !text.trim() ? "Retirer la réponse" : "Publier la réponse"}
        </Button>
      </Sheet>
    </>
  );
}

/** Masquer le texte d'un avis, après confirmation, ou le réafficher. */
export function HideButton({ id, hidden }: { id: string; hidden: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string>();
  const [busy, startSaving] = useTransition();

  function save(next: boolean) {
    setError(undefined);
    startSaving(async () => {
      const res = await callAction(setReviewHidden(id, next));
      if (res.ok) sheet.current?.close();
      else setError(res.error);
    });
  }

  if (hidden) {
    return (
      <span className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" state={busy ? "loading" : "idle"} onClick={() => save(false)}>
          <Eye aria-hidden strokeWidth={2} />
          Réafficher
        </Button>
        {error ? (
          <span role="alert" className="text-[13px] font-medium text-danger">
            {error}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => sheet.current?.showModal()}>
        <EyeOff aria-hidden strokeWidth={2} />
        Masquer
      </Button>
      <Sheet ref={sheet} title="Masquer ce commentaire ?" onClose={() => setError(undefined)}>
        <SheetText>Les visiteurs verront «&nbsp;Commentaire masqué par le vendeur&nbsp;» à la place du texte. La note, elle, compte toujours dans votre moyenne.</SheetText>
        {error ? <FormAlert>{error}</FormAlert> : null}
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button size="lg" state={busy ? "loading" : "idle"} onClick={() => save(true)} className="sm:flex-1">
            Masquer le texte
          </Button>
          <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()} className="sm:flex-1">
            Le laisser visible
          </Button>
        </div>
      </Sheet>
    </>
  );
}

/** « Demander un avis » : un e-mail à chaque client qui n'a pas encore été sollicité. */
export function AskReviews({ count, storeName, className }: { count: number; storeName: string; className?: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<{ sent: number; left: number; limited: boolean }>();
  const [error, setError] = useState<string>();
  const [busy, startSending] = useTransition();

  function send() {
    setError(undefined);
    startSending(async () => {
      const res = await callAction(askReviews());
      if (res.ok) setResult(res);
      else setError(res.error);
    });
  }

  return (
    <>
      {count > 0 ? (
        <Button onClick={() => sheet.current?.showModal()} className={className}>
          <Send aria-hidden strokeWidth={2} />
          Demander un avis
        </Button>
      ) : null}
      {/* Reste en place une fois tout le monde sollicité : c'est là que s'affiche le résultat. */}
      <Sheet
        ref={sheet}
        title="Demander un avis"
        onClose={() => {
          setResult(undefined);
          setError(undefined);
        }}
      >
        {result ? (
          <>
            <FormAlert tone="success">{resultText(result)}</FormAlert>
            <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()}>
              Fermer
            </Button>
          </>
        ) : (
          <>
            <SheetText>
              {count > 1 ? `${plural(count, "client")} recevront cet e-mail, avec le lien pour noter leur achat.` : "Votre client recevra cet e-mail, avec le lien pour noter son achat."} Il n&apos;est envoyé qu&apos;une fois.
            </SheetText>
            <figure className="flex flex-col gap-1.5 rounded-[18px] border border-line-strong px-4 py-3.5 text-[14.5px]">
              <strong className="font-semibold">Qu&apos;en avez-vous pensé&nbsp;?</strong>
              <p className="text-pretty text-ink-soft">
                Bonjour Awa, vous avez acheté «&nbsp;Nom du produit&nbsp;» sur {storeName}. Votre avis aide les prochains acheteurs à choisir, et le vendeur à s&apos;améliorer.
              </p>
            </figure>
            {error ? <FormAlert>{error}</FormAlert> : null}
            <Button size="lg" state={busy ? "loading" : "idle"} onClick={send}>
              Envoyer {plural(count, "e-mail")}
            </Button>
          </>
        )}
      </Sheet>
    </>
  );
}

function resultText({ sent, left, limited }: { sent: number; left: number; limited: boolean }) {
  const done = sent > 1 ? `${plural(sent, "e-mail")} envoyés.` : sent === 1 ? "1 e-mail envoyé." : "Tous vos clients ont déjà été sollicités.";
  if (left === 0) return sent ? `${done} Les avis apparaîtront sur cette page.` : done;
  if (limited) return `${done} L'envoi est limité chaque jour\u00a0: revenez demain pour ${left > 1 ? `les ${left} autres clients` : "le dernier client"}.`;
  return `${done} ${left > 1 ? `${left} n'ont pas pu partir` : "1 n'a pas pu partir"}\u00a0: réessayez dans un instant.`;
}
