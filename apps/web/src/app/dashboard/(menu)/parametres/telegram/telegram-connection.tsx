"use client";

import { Check, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, LoadingDots, type ButtonState } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { callAction } from "@/lib/call-action";
import { createTelegramLink, disconnectTelegram } from "../actions";

/** Temps laissé pour toucher « Démarrer » dans Telegram. */
const WAIT_MS = 120_000;

/** Connexion du compte Telegram du vendeur au bot, ou déconnexion. */
export function TelegramConnection({ linked, username }: { linked: boolean; username: string | null }) {
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<ButtonState>("idle");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string>();

  // Telegram ouvert : on regarde si la connexion est faite, toutes les 3 s et au retour sur la page.
  useEffect(() => {
    if (!waiting || linked) return;
    const started = Date.now();
    const check = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - started > WAIT_MS) setWaiting(false);
      router.refresh();
    };
    const timer = setInterval(check, 3000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [waiting, linked, router]);

  async function connect() {
    if (state !== "idle") return;
    setError(undefined);
    setState("loading");
    // Onglet ouvert tout de suite (sinon bloqué par le navigateur), adresse fixée ensuite.
    const tab = window.open("about:blank", "_blank");
    const res = await callAction(createTelegramLink());
    setState("idle");
    if (!res.ok) {
      tab?.close();
      return setError(res.error);
    }
    setWaiting(true);
    if (tab) tab.location.href = res.data.url;
    else window.location.href = res.data.url;
  }

  async function disconnect() {
    setError(undefined);
    setState("loading");
    const res = await callAction(disconnectTelegram());
    setState("idle");
    if (!res.ok) return setError(res.error);
    sheet.current?.close();
    setWaiting(false);
    router.refresh();
  }

  if (!linked)
    return (
      <Shell title="Recevez vos ventes sur Telegram" text="Un message à chaque vente payée. C'est gratuit.">
        {waiting ? (
          <p role="status" className="flex items-center gap-3 text-[15px] font-medium text-ink-soft">
            <LoadingDots className="text-brand" />
            Touchez «&nbsp;Démarrer&nbsp;» dans Telegram
          </p>
        ) : null}
        {error ? <FormAlert className="w-full">{error}</FormAlert> : null}
        <Button size="lg" state={state} onClick={() => void connect()} className="w-full">
          <Send aria-hidden strokeWidth={2} />
          {waiting ? "Rouvrir Telegram" : "Connecter Telegram"}
        </Button>
      </Shell>
    );

  return (
    <Shell
      title={username ? `@${username.replace(/^@/, "")}` : "Votre compte Telegram"}
      text="Chaque vente payée vous est annoncée ici."
      badge={
        <Badge tone="success" icon={Check}>
          Connecté
        </Badge>
      }
    >
      <Button variant="secondary" size="lg" onClick={() => sheet.current?.showModal()} className="w-full">
        Déconnecter
      </Button>
      <Sheet ref={sheet} title="Déconnecter Telegram&nbsp;?" onClose={() => setError(undefined)} className="text-left">
        <SheetText>Vous ne recevrez plus de message à chaque vente. Vous pourrez reconnecter Telegram quand vous voulez.</SheetText>
        {error ? <FormAlert>{error}</FormAlert> : null}
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button variant="danger" size="lg" state={state} onClick={() => void disconnect()} className="sm:flex-1">
            Déconnecter
          </Button>
          <Button variant="secondary" size="lg" onClick={() => sheet.current?.close()} className="sm:flex-1">
            Rester connecté
          </Button>
        </div>
      </Sheet>
    </Shell>
  );
}

function Shell({ title, text, badge, children }: { title: string; text: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" aria-label="Connexion Telegram" className="flex flex-col items-center justify-center gap-5 py-7 text-center lg:py-9">
      {/* Bleu de Telegram */}
      <span className="flex size-[72px] items-center justify-center rounded-full bg-[#229ED9] text-white">
        <Send aria-hidden className="size-8 -translate-x-0.5" strokeWidth={1.9} />
      </span>
      <div className="flex max-w-[320px] flex-col items-center gap-1.5">
        {badge}
        <h2 className="text-xl leading-tight font-semibold tracking-[-0.03em] text-balance break-words">{title}</h2>
        <p className="text-[15px] text-pretty text-ink-muted">{text}</p>
      </div>
      <div className="flex w-full flex-col items-center gap-4">{children}</div>
    </Card>
  );
}
