"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties } from "react";
import { Check, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import { StoreAvatar } from "@/components/store/store-avatar";
import { Button, type ButtonState } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { STORE_COLORS } from "@/lib/countries";
import { squareImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { backgroundOk, BG_PRESETS, buttonColorOk } from "@/lib/theme";
import { saveAppearanceSettings } from "../actions";

type Props = { storeId: string; name: string; initial: { logoUrl: string | null; accentColor: string; bgColor: string } };

/** Logo, couleur du bouton et fond de la boutique, avec aperçu en direct. */
export function AppearanceEditor({ storeId, name, initial }: Props) {
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl);
  const [accent, setAccent] = useState(initial.accentColor.toUpperCase());
  const [bg, setBg] = useState(initial.bgColor.toUpperCase());
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  const fileInput = useRef<HTMLInputElement>(null);

  const accentOk = buttonColorOk(accent);
  const bgOk = backgroundOk(bg);
  const dirty = logoUrl !== initial.logoUrl || accent !== initial.accentColor.toUpperCase() || bg !== initial.bgColor.toUpperCase();

  async function onLogo(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setError("Choisissez une image JPG, PNG ou WebP.");
    setUploading(true);
    try {
      const blob = await squareImage(file, 512);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${storeId}/logo-${crypto.randomUUID()}.${ext}`;
      const bucket = createClient().storage.from("public-assets");
      const { error: upError } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (upError) throw upError;
      setLogoUrl(bucket.getPublicUrl(path).data.publicUrl);
    } catch {
      setError("Envoi impossible. Vérifiez votre connexion puis réessayez.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function save() {
    if (!accentOk || !bgOk) return;
    setState("loading");
    setError(null);
    const res = await saveAppearanceSettings({ logoUrl, accentColor: accent, bgColor: bg });
    if (!res.ok) {
      setState("idle");
      setError(res.error);
      return;
    }
    setState("success");
    router.refresh();
    setTimeout(() => setState("idle"), 1600);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
      <div className="flex flex-col gap-5">
        {/* Logo */}
        <section className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
          <h2 className="text-[15px] font-bold">Logo</h2>
          <div className="flex items-center gap-4">
            <div className="relative">
              <StoreAvatar name={name} logoUrl={logoUrl} color={accent} size={72} />
              {uploading ? (
                <span className="absolute inset-0 flex items-center justify-center rounded-[18px] bg-white/80">
                  <Loader2 aria-hidden className="size-6 animate-spin text-brand" />
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
                <ImagePlus aria-hidden strokeWidth={2} />
                {logoUrl ? "Changer" : "Ajouter un logo"}
              </Button>
              {logoUrl ? (
                <Button variant="ghost" size="sm" onClick={() => setLogoUrl(null)} disabled={uploading} className="text-danger hover:bg-danger-bg">
                  <Trash2 aria-hidden strokeWidth={2} />
                  Retirer
                </Button>
              ) : null}
            </div>
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void onLogo(e.target.files?.[0])} />
          </div>
          <p className="text-[13px] text-ink-muted">Image carrée de préférence. Sans logo, vos initiales s&apos;affichent sur la couleur du bouton.</p>
        </section>

        {/* Bouton */}
        <section className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
          <h2 className="text-[15px] font-bold">Couleur des boutons</h2>
          <Swatches
            options={STORE_COLORS.map((c) => ({ value: c.value, name: c.name }))}
            value={accent}
            onChange={setAccent}
            ringOnLight={false}
          />
          <CustomColor value={accent} onChange={setAccent} ok={accentOk} badText="Trop claire : le texte blanc du bouton serait illisible." />
        </section>

        {/* Fond */}
        <section className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
          <h2 className="text-[15px] font-bold">Fond de la boutique</h2>
          <Swatches options={BG_PRESETS.map((c) => ({ value: c.value, name: c.name }))} value={bg} onChange={setBg} ringOnLight />
          <CustomColor value={bg} onChange={setBg} ok={bgOk} badText="Trop foncé : choisissez un fond clair pour garder le texte lisible." />
        </section>

        {error ? <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger">{error}</p> : null}

        <Button size="lg" state={state} onClick={() => void save()} disabled={!dirty || !accentOk || !bgOk || uploading} className="lg:w-fit">
          Enregistrer l&apos;apparence
        </Button>
      </div>

      {/* Aperçu en direct */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <span className="mb-2 block text-xs font-semibold tracking-wide text-ink-muted uppercase">Aperçu</span>
        <div
          className="overflow-hidden rounded-panel border border-line-strong"
          style={{ background: bgOk ? bg : "#FFFFFF", "--store": accentOk ? accent : initial.accentColor } as CSSProperties}
        >
          <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2.5">
            <StoreAvatar name={name} logoUrl={logoUrl} color={accentOk ? accent : initial.accentColor} size={26} />
            <span className="truncate text-[13px] font-bold">{name}</span>
            <VerifiedBadge size={13} />
          </div>
          <div className="flex flex-col gap-3 p-4">
            <div className="aspect-[4/3] rounded-card bg-black/[0.06]" />
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-bold">Votre produit</span>
              <span className="text-[15px] font-bold tabular-nums">5 000 F CFA</span>
            </div>
            <span
              className="flex h-11 items-center justify-center rounded-[10px] text-sm font-bold text-white"
              style={{ background: "var(--store)" }}
            >
              Acheter maintenant →
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Swatches({
  options,
  value,
  onChange,
  ringOnLight,
}: {
  options: { value: string; name: string }[];
  value: string;
  onChange: (v: string) => void;
  ringOnLight: boolean;
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2.5">
      {options.map((o) => {
        const active = o.value.toUpperCase() === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.name}
            title={o.name}
            onClick={() => onChange(o.value.toUpperCase())}
            className={cn(
              "pressable flex size-10 items-center justify-center rounded-full",
              ringOnLight ? "ring-1 ring-black/15" : "",
              active && "ring-2 ring-ink ring-offset-2",
            )}
            style={{ background: o.value }}
          >
            {active ? <Check aria-hidden className={cn("size-4", ringOnLight ? "text-ink" : "text-white")} strokeWidth={3} /> : null}
          </button>
        );
      })}
    </div>
  );
}

function CustomColor({ value, onChange, ok, badText }: { value: string; onChange: (v: string) => void; ok: boolean; badText: string }) {
  // Saisie en cours (code incomplet) ; sinon le champ suit la couleur choisie.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <label className="relative flex size-10 shrink-0 cursor-pointer overflow-hidden rounded-full ring-1 ring-black/15" style={{ background: value }}>
          <span className="sr-only">Choisir une couleur personnalisée</span>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <input
          value={text}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
              setDraft(null);
              onChange(v.toUpperCase());
            } else setDraft(v);
          }}
          spellCheck={false}
          maxLength={7}
          aria-label="Code couleur"
          className="h-10 w-28 rounded-field border border-line-strong px-3 font-mono text-sm uppercase focus:border-brand focus:outline-none"
        />
        <span className="text-[13px] text-ink-muted">Couleur personnalisée</span>
      </div>
      {!ok ? <span className="text-[13px] text-danger">{badText}</span> : null}
    </div>
  );
}
