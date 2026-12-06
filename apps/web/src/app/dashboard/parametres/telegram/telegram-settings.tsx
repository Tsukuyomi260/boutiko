"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Send } from "lucide-react";
import { Button, LoadingDots, type ButtonState } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { createTelegramLink, disconnectTelegram, saveTelegramPrefs } from "../actions";

type Props = { linked: boolean; username: string | null; prefs: { sales: boolean; failures: boolean; payouts: boolean } };

export function TelegramSettings({ linked, username, prefs: initialPrefs }: Props) {
  const router = useRouter();
  const [state, setState] = useState<ButtonState>("idle");
  const [waiting, setWaiting] = useState(false);
  const [prefs, setPrefs] = useState(initialPrefs);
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

  async function toggle(key: keyof typeof prefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    const res = await saveTelegramPrefs(next);
    if (!res.ok) {
      setPrefs(prefs);
      setError(res.error);
    }
  }

  if (!linked) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-panel border border-line-strong px-5 py-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-[#229ED9] text-white">
          <Send aria-hidden className="size-7 -translate-x-0.5" strokeWidth={2} />
        </span>
        <div className="flex max-w-[380px] flex-col gap-1.5">
          <strong className="text-lg font-bold">Recevez vos ventes sur Telegram</strong>
          <p className="text-sm text-ink-muted">Une alerte instantanée à chaque vente, paiement échoué ou retrait. Gratuit, sans application de plus.</p>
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

  const ROWS: { key: keyof typeof prefs; label: string; hint: string }[] = [
    { key: "sales", label: "Ventes", hint: "Montant, produit et client" },
    { key: "failures", label: "Paiements échoués", hint: "Avec le motif, pour relancer le client" },
    { key: "payouts", label: "Retraits", hint: "Demande, envoi ou refus" },
  ];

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

      <div className="flex flex-col divide-y divide-line rounded-panel border border-line-strong">
        <span className="flex items-center gap-2 px-4 py-3 text-sm font-bold">
          <BellRing aria-hidden className="size-4 text-brand" /> Alertes envoyées
        </span>
        {ROWS.map((r) => (
          <label key={r.key} className="flex cursor-pointer items-center gap-3 px-4 py-3">
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-semibold">{r.label}</span>
              <span className="text-xs text-ink-muted">{r.hint}</span>
            </span>
            <span
              role="switch"
              aria-checked={prefs[r.key]}
              tabIndex={0}
              onClick={() => void toggle(r.key)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void toggle(r.key);
                }
              }}
              className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", prefs[r.key] ? "bg-brand" : "bg-line-strong")}
            >
              <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-transform", prefs[r.key] ? "translate-x-[18px]" : "translate-x-0.5")} />
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      <p className="text-xs text-ink-muted">Pour tout arrêter depuis Telegram, envoyez /stop au bot.</p>
    </div>
  );
}
