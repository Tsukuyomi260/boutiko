"use client";

import { useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { squareImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";

/** Image de couverture carrée : réduite sur le téléphone puis envoyée. */
export function CoverPicker({
  storeId,
  value,
  onChange,
}: {
  storeId: string;
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setError("Choisissez une image JPG, PNG ou WebP.");
      return;
    }
    setUploading(true);
    try {
      const blob = await squareImage(file, 1080);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${storeId}/products/${crypto.randomUUID()}.${ext}`;
      const bucket = createClient().storage.from("public-assets");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      onChange(bucket.getPublicUrl(path).data.publicUrl);
    } catch {
      setError("Envoi impossible. Vérifiez votre connexion puis réessayez.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex items-start gap-4">
      <label
        className={cn(
          "pressable relative flex size-[104px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-card border border-dashed border-line-strong bg-sidebar text-ink-muted hover:border-brand hover:text-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
          value && "border-solid",
          uploading && "pointer-events-none",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="absolute inset-0 size-full object-cover motion-safe:animate-fade-in" />
        ) : (
          <>
            <ImagePlus aria-hidden className="size-6" strokeWidth={1.7} />
            <span className="text-xs font-semibold">Image</span>
          </>
        )}
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/80">
            <Loader2 aria-hidden className="size-6 animate-spin text-brand" />
          </span>
        ) : null}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label={value ? "Changer l'image" : "Ajouter une image"}
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <div className="flex min-w-0 flex-col gap-1 pt-1">
        <span className="text-sm font-medium">Image de couverture</span>
        <span className="text-[13px] leading-snug text-ink-muted">
          Carrée de préférence : c&apos;est elle qui donne envie de cliquer.
        </span>
        {value && !uploading ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="pressable -ml-1 h-8 w-fit rounded-[8px] px-1 text-[13px] font-medium text-ink-muted hover:text-ink"
          >
            Retirer l&apos;image
          </button>
        ) : null}
        {error ? (
          <span role="alert" className="text-[13px] text-danger">
            {error}
          </span>
        ) : null}
      </div>
    </div>
  );
}
