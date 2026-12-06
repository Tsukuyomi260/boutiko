"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, Send } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { saveMetaSettings, sendMetaTestEvent } from "./actions";

type Initial = { pixelId: string; hasToken: boolean; testEventCode: string };
type Errors = Partial<Record<"pixelId" | "token" | "testCode", string>>;
type Notice = { tone: "success" | "error"; text: string } | null;

const EVENTS: { name: string; when: string; source: string; live: boolean }[] = [
  { name: "PageView", when: "Chaque page de votre boutique", source: "Pixel", live: true },
  { name: "ViewContent", when: "Visite d'une page produit", source: "Pixel", live: true },
  { name: "InitiateCheckout", when: "Ouverture du paiement", source: "Pixel + serveur", live: false },
  { name: "Purchase", when: "Vente terminée, avec le montant", source: "Pixel + serveur, sans doublon", live: false },
  { name: "PaymentFailed", when: "Paiement échoué, avec le motif", source: "Serveur", live: false },
];

/** Pixel Meta + API de conversion. Le jeton n'est jamais renvoyé au navigateur. */
export function MetaSettingsForm({ initial }: { initial: Initial }) {
  const [pixelId, setPixelId] = useState(initial.pixelId);
  const [hasToken, setHasToken] = useState(initial.hasToken);
  const [editingToken, setEditingToken] = useState(!initial.hasToken);
  const [token, setToken] = useState("");
  const [testCode, setTestCode] = useState(initial.testEventCode);
  const [errors, setErrors] = useState<Errors>({});
  const [saveState, setSaveState] = useState<ButtonState>("idle");
  const [testState, setTestState] = useState<ButtonState>("idle");
  const [notice, setNotice] = useState<Notice>(null);

  async function save(removeToken = false) {
    setErrors({});
    setNotice(null);
    setSaveState("loading");
    const res = await saveMetaSettings({
      pixelId,
      token: removeToken ? "" : editingToken && token.trim() ? token : undefined,
      testEventCode: testCode,
    });
    if (!res.ok) {
      setSaveState("idle");
      if (res.field) setErrors({ [res.field]: res.error });
      else setNotice({ tone: "error", text: res.error });
      return;
    }
    setHasToken(res.data.hasToken);
    setEditingToken(!res.data.hasToken);
    setToken("");
    setSaveState("success");
    setTimeout(() => setSaveState("idle"), 1800);
  }

  async function test() {
    setErrors({});
    setNotice(null);
    setTestState("loading");
    const res = await sendMetaTestEvent();
    if (!res.ok) {
      setTestState("idle");
      if (res.field) setErrors({ [res.field]: res.error });
      else setNotice({ tone: "error", text: res.error });
      return;
    }
    setTestState("success");
    setNotice({ tone: "success", text: "Meta a bien reçu l'événement. Il apparaît dans « Tester les événements » d'ici quelques secondes." });
    setTimeout(() => setTestState("idle"), 1800);
  }

  const status = !pixelId.trim() ? null : hasToken ? "Pixel + API de conversion actifs" : "Pixel actif";

  return (
    <section aria-labelledby="meta-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="meta-title" className="text-base font-bold">
          Publicité Meta (Facebook, Instagram)
        </h2>
        {status && initial.pixelId ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-brand">
            <span aria-hidden className="size-1.5 rounded-full bg-accent" />
            {status}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-5 rounded-card border border-line-strong p-4 sm:p-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          Suivez vos visites et vos ventes dans le Gestionnaire d&apos;événements Meta pour mesurer et optimiser vos publicités.
        </p>

        <Field
          label="Identifiant du pixel"
          inputMode="numeric"
          autoComplete="off"
          placeholder="123456789012345"
          value={pixelId}
          onChange={(e) => setPixelId(e.target.value.replace(/[^\d]/g, ""))}
          error={errors.pixelId}
          hint="Gestionnaire d'événements → votre jeu de données (pixel) → Paramètres → Identifiant."
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Jeton de l&apos;API de conversion</span>
          {hasToken && !editingToken ? (
            <div className="flex flex-wrap items-center gap-2 rounded-field border border-line-strong bg-sidebar px-3 py-2">
              <CheckCircle2 aria-hidden className="size-4 text-brand-2" strokeWidth={2.2} />
              <span className="text-sm font-medium">Jeton enregistré</span>
              <span className="text-sm tracking-widest text-ink-muted">••••••••</span>
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditingToken(true)}>
                  Remplacer
                </Button>
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-bg" onClick={() => void save(true)}>
                  Supprimer
                </Button>
              </span>
            </div>
          ) : (
            <>
              <Input
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="EAAG…"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                invalid={Boolean(errors.token)}
                aria-label="Jeton de l'API de conversion"
              />
              {errors.token ? (
                <span className="text-[13px] text-danger">{errors.token}</span>
              ) : (
                <span className="text-[13px] text-ink-muted">
                  Facultatif mais recommandé : vos ventes sont comptées même avec un bloqueur de pub. Paramètres du pixel → API
                  Conversions → Générer un jeton d&apos;accès.
                </span>
              )}
            </>
          )}
        </div>

        <Field
          label="Code de test (facultatif)"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="TEST12345"
          value={testCode}
          onChange={(e) => setTestCode(e.target.value.trim())}
          error={errors.testCode}
          hint="Onglet « Tester les événements » de Meta. Utilisé seulement par le bouton « Envoyer un test » : vos vraies ventes ne sont jamais envoyées en test."
        />

        {notice ? (
          <div
            role={notice.tone === "error" ? "alert" : "status"}
            className={cn(
              "flex items-start gap-2 rounded-field px-3 py-2.5 text-sm motion-safe:animate-fade-in",
              notice.tone === "error" ? "bg-danger-bg text-danger" : "bg-tint text-brand",
            )}
          >
            {notice.tone === "error" ? (
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} />
            ) : (
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} />
            )}
            {notice.text}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button state={saveState} onClick={() => void save()} className="sm:flex-1">
            Enregistrer
          </Button>
          <Button variant="secondary" state={testState} onClick={() => void test()} disabled={!hasToken} className="sm:flex-1">
            <Send aria-hidden strokeWidth={2} />
            Envoyer un test
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-card border border-line-strong p-4 sm:p-5">
        <h3 className="text-sm font-bold">Événements suivis</h3>
        <ul className="divide-y divide-line">
          {EVENTS.map((e) => (
            <li key={e.name} className="flex items-center gap-3 py-2.5">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-mono text-[13px] font-semibold">{e.name}</span>
                <span className="text-[13px] text-ink-muted">
                  {e.when} · {e.source}
                </span>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 text-[11px] leading-5 font-bold",
                  e.live ? "bg-tint text-brand" : "bg-subtle text-ink-muted",
                )}
              >
                {e.live ? "Actif" : "Avec le paiement"}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[13px] leading-relaxed text-ink-muted">
          Les motifs d&apos;échec envoyés : solde insuffisant, annulé par l&apos;acheteur, pas de validation à temps, refusé par
          l&apos;opérateur ou la banque, numéro ou carte invalide, plafond dépassé, erreur technique.
        </p>
      </div>
    </section>
  );
}
