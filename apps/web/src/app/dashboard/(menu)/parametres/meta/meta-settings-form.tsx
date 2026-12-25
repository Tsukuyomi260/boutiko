"use client";

import { Check, KeyRound, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, type ButtonState } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetText } from "@/components/ui/sheet";
import { callAction } from "@/lib/call-action";
import { useErrorFocus } from "@/lib/use-error-focus";
import { saveMetaSettings, sendMetaTestEvent } from "../actions";

/** Réglages enregistrés. Le jeton lui-même n'est jamais renvoyé au navigateur. */
type Saved = { pixelId: string; hasToken: boolean; testCode: string };
type FormError = { message: string; field?: "pixelId" | "token" | "testCode"; /** Erreur de la carte « Tester l'envoi ». */ test?: boolean };

/** Pixel Meta, API de conversion et événement de test. */
export function MetaSettingsForm({ initial }: { initial: Saved }) {
  const form = useRef<HTMLDivElement>(null);
  const removeSheet = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(initial);
  const [pixelId, setPixelId] = useState(initial.pixelId);
  const [testCode, setTestCode] = useState(initial.testCode);
  const [token, setToken] = useState("");
  /** Le jeton est déjà enregistré : le champ ne s'ouvre que pour le remplacer. */
  const [replacing, setReplacing] = useState(false);

  const [error, setError] = useState<FormError>();
  const [received, setReceived] = useState(false);
  const [saveState, setSaveState] = useState<ButtonState>("idle");
  const [testState, setTestState] = useState<ButtonState>("idle");
  const [removeState, setRemoveState] = useState<ButtonState>("idle");
  useErrorFocus(form, error);

  const busy = [saveState, testState, removeState].includes("loading");
  const fieldError = (field: FormError["field"]) => (error?.field === field ? error?.message : undefined);
  /** Sans champ précis, ou champ du jeton replié : le message s'affiche pour toute la carte. */
  const tokenHidden = saved.hasToken && !replacing;
  const formError = error && !error.test && (!error.field || (error.field === "token" && tokenHidden)) ? error.message : undefined;
  const edit = (set: (v: string) => void) => (value: string) => {
    set(value);
    setError(undefined);
    setReceived(false);
  };

  /** Enregistre pixel, jeton et code de test ; undefined : refusé, l'erreur est affichée. */
  async function save(): Promise<Saved | undefined> {
    const res = await callAction(saveMetaSettings({ pixelId, token: token.trim() || undefined, testEventCode: testCode }));
    if (!res.ok) {
      setError({ message: res.error, field: res.field });
      return;
    }
    const next = { pixelId, hasToken: res.data.hasToken, testCode };
    setSaved(next);
    setToken("");
    setReplacing(false);
    return next;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(undefined);
    setSaveState("loading");
    if (!(await save())) return setSaveState("idle");
    setSaveState("success");
    setTimeout(() => setSaveState("idle"), 1400);
  }

  async function test() {
    if (busy) return;
    setError(undefined);
    setReceived(false);
    setTestState("loading");
    // Le serveur teste ce qui est enregistré : on enregistre d'abord ce qui vient d'être tapé.
    const upToDate = pixelId === saved.pixelId && testCode === saved.testCode && !token.trim();
    if (!upToDate && !(await save())) return setTestState("idle");
    const res = await callAction(sendMetaTestEvent());
    if (!res.ok) {
      setTestState("idle");
      return setError({ message: res.error, field: res.field, test: !res.field });
    }
    setReceived(true);
    setTestState("success");
    setTimeout(() => setTestState("idle"), 1400);
  }

  async function removeToken() {
    setError(undefined);
    setRemoveState("loading");
    // Seul le jeton change : le reste garde ses valeurs enregistrées.
    const res = await callAction(saveMetaSettings({ pixelId: saved.pixelId, token: "", testEventCode: saved.testCode }));
    setRemoveState("idle");
    removeSheet.current?.close();
    if (!res.ok) return setError({ message: res.error });
    setSaved({ ...saved, hasToken: false });
  }

  return (
    <div ref={form} className="flex flex-col gap-3 lg:gap-4">
      <Card>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <CardHeader
            title="Vos identifiants"
            description={saved.pixelId ? undefined : "Dans Meta, ouvrez le Gestionnaire d'événements."}
            action={
              saved.pixelId ? (
                <Badge tone="success" icon={Check}>
                  {saved.hasToken ? "Pixel et API actifs" : "Pixel actif"}
                </Badge>
              ) : null
            }
          />
          <Field
            label="Identifiant du pixel"
            inputMode="numeric"
            autoComplete="off"
            placeholder="123456789012345"
            value={pixelId}
            onChange={(e) => edit(setPixelId)(e.target.value.replace(/\D/g, ""))}
            error={fieldError("pixelId")}
            hint={"Votre jeu de données, onglet Paramètres, ligne «\u00a0Identifiant\u00a0»."}
          />
          {tokenHidden ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Jeton de l&apos;API de conversion</span>
              <div className="flex min-h-[54px] flex-wrap items-center gap-x-3 rounded-field bg-tint py-1 pr-1.5 pl-[18px]">
                <span className="flex flex-1 items-center gap-2.5 py-2 text-[15px] font-medium whitespace-nowrap">
                  <KeyRound aria-hidden className="size-[19px] shrink-0 text-brand" strokeWidth={1.9} />
                  Enregistré
                </span>
                <span className="flex">
                  <Button variant="ghost" className="h-11 px-3.5 text-sm hover:bg-tint-strong" onClick={() => setReplacing(true)}>
                    Remplacer
                  </Button>
                  <Button variant="ghost" className="h-11 px-3.5 text-sm text-danger hover:bg-danger-bg hover:text-danger" onClick={() => removeSheet.current?.showModal()}>
                    Retirer
                  </Button>
                </span>
              </div>
            </div>
          ) : (
            <Field
              label="Jeton de l'API de conversion"
              optional
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="EAAG…"
              value={token}
              onChange={(e) => edit(setToken)(e.target.value)}
              error={fieldError("token")}
              hint={"Paramètres du jeu de données, «\u00a0Générer un jeton d'accès\u00a0». Avec lui, une vente est comptée même si le client bloque les publicités."}
              autoFocus={replacing}
            />
          )}
          {formError ? <FormAlert>{formError}</FormAlert> : null}
          <Button type="submit" size="lg" state={saveState}>
            Enregistrer
          </Button>
        </form>
      </Card>

      <Card as="section" aria-labelledby="tester" className="flex flex-col gap-4">
        <CardHeader id="tester" title="Tester l'envoi" description="Envoie une visite d'essai à Meta. Vos vraies ventes ne sont jamais envoyées en test." />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <Field
            label="Code de test"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="TEST12345"
            value={testCode}
            onChange={(e) => edit(setTestCode)(e.target.value.trim())}
            error={fieldError("testCode")}
            hint={"Dans Meta, onglet «\u00a0Tester les événements\u00a0»."}
            className="flex-1"
          />
          {/* mt : aligné sur le champ, sous son libellé. */}
          <Button variant="secondary" size="lg" state={testState} onClick={() => void test()} className="sm:mt-[29px]">
            <Send aria-hidden strokeWidth={1.9} />
            Envoyer un test
          </Button>
        </div>
        {error?.test ? <FormAlert>{error.message}</FormAlert> : null}
        {received ? <FormAlert tone="success">Meta a bien reçu la visite d&apos;essai. Elle s&apos;affiche dans «&nbsp;Tester les événements&nbsp;» d&apos;ici quelques secondes.</FormAlert> : null}
      </Card>

      <Sheet ref={removeSheet} title="Retirer le jeton&nbsp;?">
        <SheetText>Le pixel continue de fonctionner, mais les ventes ne seront plus envoyées à Meta par notre serveur.</SheetText>
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button variant="danger" size="lg" state={removeState} onClick={() => void removeToken()} className="sm:flex-1">
            Retirer le jeton
          </Button>
          <Button variant="secondary" size="lg" onClick={() => removeSheet.current?.close()} className="sm:flex-1">
            Garder
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
