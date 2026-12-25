"use client";

import { useRef, useState } from "react";
import { PreviewButton } from "@/components/dashboard/phone-preview";
import { SaveBar } from "@/components/dashboard/save-bar";
import { LogoPicker } from "@/components/store/logo-picker";
import { StorePreview, StorePreviewPanel } from "@/components/store/store-preview";
import type { ButtonState } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ColorSwatches } from "@/components/ui/color-swatches";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { STORE_COLORS, STORE_DESCRIPTION_MAX } from "@/lib/countries";
import type { MyStore } from "@/lib/store";
import type { PublicProductCard } from "@/lib/storefront";
import { backgroundOk, BG_PRESETS, buttonColorOk } from "@/lib/theme";
import { useErrorFocus } from "@/lib/use-error-focus";
import { useUnsavedWarning } from "@/lib/use-unsaved-warning";
import { saveAppearanceSettings } from "../actions";
import { APPEARANCE_GRID } from "../shared";

type Props = { store: MyStore; products: PublicProductCard[] };
type Values = Pick<MyStore, "name" | "logoUrl" | "accentColor" | "bgColor" | "showOtherProducts"> & { description: string };

/** Nom, logo, couleurs et pages produit : tout s'enregistre d'un coup, avec l'aperçu en direct. */
export function AppearanceEditor({ store, products }: Props) {
  const form = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Values>(() => ({
    name: store.name,
    description: store.description ?? "",
    logoUrl: store.logoUrl,
    accentColor: store.accentColor.toUpperCase(),
    bgColor: store.bgColor.toUpperCase(),
    showOtherProducts: store.showOtherProducts,
  }));
  const [saved, setSaved] = useState(values);
  const [uploading, setUploading] = useState(false);
  const [state, setState] = useState<ButtonState>("idle");
  const [error, setError] = useState<{ message: string; field?: string }>();
  useErrorFocus(form, error);
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  const dirty = (Object.keys(values) as (keyof Values)[]).some((k) => values[k] !== saved[k]);
  useUnsavedWarning(dirty);

  const set =
    <K extends keyof Values>(key: K) =>
    (value: Values[K]) => {
      setValues((v) => ({ ...v, [key]: value }));
      setError(undefined);
    };

  async function save() {
    if (state !== "idle") return;
    setError(undefined);
    const clean = { ...values, name: values.name.trim().replace(/\s+/g, " "), description: values.description.trim() };
    if (clean.name.length < 2) return setError({ message: "Donnez un nom à votre boutique.", field: "name" });
    setState("loading");
    const res = await callAction(saveAppearanceSettings(clean));
    if (!res.ok) {
      setState("idle");
      return setError({ message: res.error, field: res.field });
    }
    setValues(clean);
    setSaved(clean);
    setState("success");
    setTimeout(() => setState("idle"), 1400);
  }

  function reset() {
    setValues(saved);
    setError(undefined);
  }

  const preview = { store: { ...values, name: values.name.trim() || "Votre boutique", description: values.description.trim() || null }, products };

  return (
    <div className={APPEARANCE_GRID}>
      <div ref={form} className="flex flex-col gap-3 lg:gap-4">
        <Card as="section" aria-labelledby="nom" className="flex flex-col gap-4">
          <CardHeader
            id="nom"
            title="Nom et présentation"
            className="items-center"
            action={
              <PreviewButton className="lg:hidden">
                <StorePreview {...preview} />
              </PreviewButton>
            }
          />
          <Field
            label="Nom de la boutique"
            name="name"
            autoComplete="organization"
            value={values.name}
            onChange={(e) => set("name")(e.target.value)}
            error={fieldError("name")}
            maxLength={80}
          />
          <TextArea
            label="Présentation"
            optional
            placeholder="Ce que vous vendez, et pour qui."
            value={values.description}
            onChange={set("description")}
            max={STORE_DESCRIPTION_MAX}
            rows={3}
            error={fieldError("description")}
          />
        </Card>

        <Card as="section" aria-labelledby="logo" className="flex flex-col gap-4">
          <CardHeader id="logo" title="Logo" />
          <LogoPicker storeId={store.id} name={values.name} color={values.accentColor} value={values.logoUrl} onChange={set("logoUrl")} onBusy={setUploading} />
        </Card>

        <Card as="section" aria-labelledby="couleur">
          <ColorSwatches
            heading={<CardHeader id="couleur" title="Couleur de la boutique" description="Bandeau, boutons et icônes." />}
            label="Couleur de la boutique"
            options={STORE_COLORS}
            value={values.accentColor}
            onChange={set("accentColor")}
            accept={buttonColorOk}
            refusal="Trop claire&nbsp;: le texte blanc des boutons serait illisible."
          />
        </Card>

        <Card as="section" aria-labelledby="fond">
          <ColorSwatches
            heading={<CardHeader id="fond" title="Fond des pages" description="Une couleur claire, pour que le texte se lise bien." />}
            label="Fond des pages"
            options={BG_PRESETS}
            value={values.bgColor}
            onChange={set("bgColor")}
            accept={backgroundOk}
            refusal="Trop foncé&nbsp;: le texte de votre boutique serait difficile à lire."
            light
          />
        </Card>

        <Card as="section" aria-labelledby="pages-produit" className="flex flex-col gap-3">
          <CardHeader id="pages-produit" title="Pages produit" />
          <label className="flex cursor-pointer items-start justify-between gap-5">
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">Montrer mes autres produits</span>
              <span className="text-sm text-pretty text-ink-muted">Jusqu&apos;à 4, en bas de chaque page produit. Sinon, le client ne voit que le produit que vous avez partagé.</span>
            </span>
            <Switch checked={values.showOtherProducts} onClick={() => set("showOtherProducts")(!values.showOtherProducts)} />
          </label>
        </Card>

        <SaveBar dirty={dirty} state={state} error={error?.field ? undefined : error?.message} disabled={uploading} onSave={() => void save()} onReset={reset} />
      </div>

      <StorePreviewPanel {...preview} note="Il change en même temps que vos choix." className="sticky top-[22px] h-[calc(100dvh-124px)] max-h-[780px] min-h-[460px] max-lg:hidden" />
    </div>
  );
}
