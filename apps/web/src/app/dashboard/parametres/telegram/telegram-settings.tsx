"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Send } from "lucide-react";
import { Button, LoadingDots, type ButtonState } from "@/components/ui/button";
import { createTelegramLink, disconnectTelegram } from "../actions";

type Props = { linked: boolean; username: string | null; firstName: string };

export function TelegramSettings({ linked, username, firstName }: Props) {
  const router = useRouter();
  const [state, setState] = useState<ButtonState>("idle");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Après l'ouverture du bot : on vérifie toutes les 3 s que la connexion est faite (2 min max).
  useEffect(() => {
    if (!waiting || linked) return;
    const started = Date.now();
    const t = setInterval(() => {
      if (Date.now() - started > 120_000) {
        setWaiting(false);
        return;
      }
      router.refresh();
    }, 3000);
    return () => clearInterval(t);
  }, [waiting, linked, router]);

  async function connect() {
    setError(null);
    setState("loading");
    // Fenêtre ouverte tout de suite (sinon bloquée par le navigateur), adresse fixée ensuite.
    const win = window.open("about:blank", "_blank");
    const res = await createTelegramLink();
    setState("idle");
    if (!res.ok) {
      win?.close();
      return setError(res.error);
    }
    if (win) win.location.href = res.data.url;
    else window.location.href = res.data.url;
    setWaiting(true);
  }

  if (!linked) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-panel border border-line-strong px-5 py-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-[#229ED9] text-white">
          <Send aria-hidden className="size-7 -translate-x-0.5" strokeWidth={2} />
        </span>
        <div className="flex max-w-[380px] flex-col gap-1.5">
          <strong className="text-lg font-bold">Recevez vos ventes sur Telegram</strong>
          <p className="text-sm text-ink-muted">Un message instantané à chaque vente réussie. Gratuit, sans application de plus.</p>
        </div>
        {waiting ? (
          <span className="flex items-center gap-2 text-sm font-medium text-ink-muted">
            <LoadingDots /> Touchez « Démarrer » dans Telegram…
          </span>
        ) : null}
        <Button size="lg" state={state} onClick={() => void connect()} className="bg-[#229ED9] hover:bg-[#1e8ec4]">
          <Send aria-hidden strokeWidth={2} />
          {waiting ? "Rouvrir Telegram" : "Connecter Telegram"}
        </Button>
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-panel border border-line-strong p-4">
        <CheckCircle2 aria-hidden className="size-6 shrink-0 text-brand-2" />
        <div className="flex min-w-0 flex-1 flex-col">
          <strong className="text-[15px]">Telegram connecté</strong>
          <span className="truncate text-[13px] text-ink-muted">{username ? `@${username.replace(/^@/, "")}` : "Compte relié"}</span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="text-danger hover:bg-danger-bg"
          onClick={async () => {
            await disconnectTelegram();
            router.refresh();
          }}
        >
          Déconnecter
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-panel border border-line-strong p-4">
        <span className="flex items-center gap-2 text-sm font-bold">
          <BellRing aria-hidden className="size-4 text-brand" /> À chaque vente réussie
        </span>
        <div className="rounded-[12px] bg-[#EEF6FB] p-3 text-[13px] leading-relaxed text-ink">
          🎉 <strong>Great {firstName || "…"} !</strong>
          <br />
          Tu viens de réaliser une nouvelle vente.
          <br />
          <br />
          💰 <strong>5 000 F CFA</strong>
          <br />
          📦 Votre produit
          <br />
          👤 Nom du client
          <br />
          🧾 Commande n° 12
        </div>
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      <p className="text-xs text-ink-muted">Pour tout arrêter depuis Telegram, envoyez /stop au bot.</p>
    </div>
  );
}
