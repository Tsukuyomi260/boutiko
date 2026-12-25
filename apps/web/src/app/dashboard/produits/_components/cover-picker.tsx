"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button, LoadingDots } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { IMAGE_TYPES, uploadSquareImage } from "@/lib/upload-image";

type CoverPickerProps = { storeId: string; value: string | null; onChange: (url: string | null) => void };

/** Image de couverture carrée : réduite sur l'appareil puis envoyée. */
export function CoverPicker({ storeId, value, onChange }: CoverPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setUploading(true);
    const res = await uploadSquareImage(file, `${storeId}/products/`, 1080);
    setUploading(false);
    if ("url" in res) onChange(res.url);
    else setError(res.error);
  }

  const pick = () => input.current?.click();

  return (
    <div className="flex items-center gap-[18px]">
      <button
        type="button"
        onClick={pick}
        disabled={uploading}
        // Le bouton d'à côté fait la même chose : inutile de s'arrêter deux fois au clavier.
        tabIndex={-1}
        aria-hidden
        className={cn(
          "pressable relative flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-[22px] lg:size-[124px]",
          value ? "bg-tint" : "border-[1.5px] border-dashed border-field bg-canvas text-ink-muted hover:border-brand hover:text-brand",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="absolute inset-0 size-full object-cover motion-safe:animate-fade-in" />
        ) : (
          <ImagePlus className="size-7" strokeWidth={1.6} />
        )}
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-brand">
            <LoadingDots />
          </span>
        ) : null}
      </button>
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
      <div className="flex min-w-0 flex-col items-start gap-2.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">Image de couverture</span>
          <span className={cn("text-sm text-pretty text-ink-muted", value && "max-sm:hidden")}>Carrée de préférence&nbsp;: c&apos;est elle qui donne envie de cliquer.</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" className="h-11 px-[18px] text-sm" onClick={pick} disabled={uploading}>
            <ImagePlus aria-hidden strokeWidth={2} />
            {value ? (
              <span>
                Changer<span className="max-sm:sr-only"> l&apos;image</span>
              </span>
            ) : (
              "Ajouter une image"
            )}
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
        ) : null}
      </div>
    </div>
  );
}
