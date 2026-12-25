"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { Button, LoadingDots } from "@/components/ui/button";
import { IMAGE_TYPES, uploadSquareImage } from "@/lib/upload-image";
import { StoreAvatar } from "./store-avatar";

type LogoPickerProps = {
  storeId: string;
  /** Sans logo : les initiales du nom, sur la couleur de la boutique. */
  name: string;
  color: string;
  value: string | null;
  onChange: (url: string | null) => void;
  /** Envoi en cours : le formulaire attend avant d'enregistrer. */
  onBusy: (busy: boolean) => void;
};

/** Logo de la boutique : réduit sur l'appareil puis envoyé. */
export function LogoPicker({ storeId, name, color, value, onChange, onBusy }: LogoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setUploading(true);
    onBusy(true);
    const res = await uploadSquareImage(file, `${storeId}/logo-`, 512);
    setUploading(false);
    onBusy(false);
    if ("url" in res) onChange(res.url);
    else setError(res.error);
  }

  return (
    <div className="flex items-center gap-[18px]">
      <span className="relative shrink-0 overflow-hidden rounded-[28px]">
        <StoreAvatar name={name} logoUrl={value} color={color} size={84} />
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-brand">
            <LoadingDots />
          </span>
        ) : null}
      </span>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" className="h-11 px-[18px] text-sm" onClick={() => input.current?.click()} disabled={uploading}>
            <ImagePlus aria-hidden strokeWidth={2} />
            {value ? "Changer" : "Ajouter un logo"}
          </Button>
          {value && !uploading ? (
            <Button variant="ghost" className="h-11 px-3.5 text-sm" onClick={() => onChange(null)}>
              Retirer
            </Button>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-[13.5px] font-medium text-danger">
            {error}
          </p>
        ) : (
          <p className="text-[13.5px] text-pretty text-ink-muted">{value ? "JPG, PNG ou WebP, carré de préférence." : "Sans logo, vos initiales s'affichent."}</p>
        )}
      </div>
    </div>
  );
}
