"use client";

import { useEffect, useRef, useState } from "react";
import {
  File as FileIcon,
  FileArchive,
  FileAudio,
  FileText,
  FileVideo,
  RotateCw,
  Trash2,
  Upload,
} from "lucide-react";
import { DrawnCheck } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatBytes, safeFileName } from "@/lib/products";
import { uploadErrorMessage, uploadWithProgress } from "@/lib/upload";
import { addProductFile, removeProductFile } from "../actions";

export type ExistingFile = { id: string; name: string; size: number; mime: string };

type UploadItem = {
  key: string;
  id?: string;
  name: string;
  size: number;
  mime: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
  file?: File;
};

/**
 * Fichiers livrés à l'acheteur (stockage privé).
 * Envoi un par un avec progression : plus fiable en 3G.
 */
export function FileManager({
  storeId,
  productId,
  initial = [],
  onStatus,
}: {
  storeId: string;
  productId: string;
  initial?: ExistingFile[];
  /** Nombre de fichiers prêts et envoi en cours, pour activer « Continuer ». */
  onStatus?: (s: { done: number; busy: boolean }) => void;
}) {
  const [files, setFiles] = useState<UploadItem[]>(() =>
    initial.map((f) => ({ key: f.id, id: f.id, name: f.name, size: f.size, mime: f.mime, progress: 1, status: "done" })),
  );
  const queue = useRef<Promise<void>>(Promise.resolve());

  const done = files.filter((f) => f.status === "done").length;
  const busy = files.some((f) => f.status === "uploading" || f.status === "queued");
  useEffect(() => {
    onStatus?.({ done, busy });
  }, [done, busy, onStatus]);

  function patch(key: string, p: Partial<UploadItem>) {
    setFiles((list) => list.map((f) => (f.key === key ? { ...f, ...p } : f)));
  }

  async function uploadOne(item: UploadItem) {
    if (!item.file) return;
    patch(item.key, { status: "uploading", progress: 0, error: undefined });
    const path = `${storeId}/${productId}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(item.name)}`;
    try {
      await uploadWithProgress({
        bucket: "product-files",
        path,
        file: item.file,
        onProgress: (p) => patch(item.key, { progress: p }),
      });
      const res = await addProductFile({ productId, path, fileName: item.name, mimeType: item.mime || null, size: item.size });
      if (!res.ok) throw new Error(res.error);
      patch(item.key, { status: "done", progress: 1, id: res.data.id, file: undefined });
    } catch (e) {
      patch(item.key, {
        status: "error",
        error: e instanceof Error && !("reason" in e) ? e.message : uploadErrorMessage(e),
      });
    }
  }

  function enqueue(item: UploadItem) {
    queue.current = queue.current.then(() => uploadOne(item));
  }

  function onSelected(list: FileList | null) {
    if (!list) return;
    const items: UploadItem[] = Array.from(list).map((file) => ({
      key: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      mime: file.type,
      progress: 0,
      status: "queued",
      file,
    }));
    setFiles((prev) => [...prev, ...items]);
    items.forEach(enqueue);
  }

  async function remove(item: UploadItem) {
    setFiles((list) => list.filter((f) => f.key !== item.key));
    if (item.id) await removeProductFile({ fileId: item.id });
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="pressable flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed border-line-strong bg-sidebar px-4 py-7 text-center hover:border-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
        <span className="flex size-12 items-center justify-center rounded-full bg-tint text-brand">
          <Upload aria-hidden className="size-5" strokeWidth={2} />
        </span>
        <span className="text-[15px] font-semibold">{files.length ? "Ajouter d'autres fichiers" : "Choisir des fichiers"}</span>
        <span className="text-[13px] text-ink-muted">PDF, ZIP, MP3, vidéo… plusieurs à la fois.</span>
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(e) => {
            onSelected(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {files.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {files.map((f) => (
            <FileRow key={f.key} item={f} onRemove={() => void remove(f)} onRetry={() => enqueue(f)} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function FileTypeIcon({ mime }: { mime: string }) {
  const props = { "aria-hidden": true, className: "size-5", strokeWidth: 1.8 } as const;
  if (mime === "application/pdf" || mime.startsWith("text/")) return <FileText {...props} />;
  if (mime.includes("zip") || mime.includes("compressed") || mime.includes("rar")) return <FileArchive {...props} />;
  if (mime.startsWith("audio/")) return <FileAudio {...props} />;
  if (mime.startsWith("video/")) return <FileVideo {...props} />;
  return <FileIcon {...props} />;
}

function FileRow({ item, onRemove, onRetry }: { item: UploadItem; onRemove: () => void; onRetry: () => void }) {
  const pct = Math.round(item.progress * 100);
  return (
    <li className="flex flex-col gap-2 rounded-card border border-line-strong p-3 motion-safe:animate-rise">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-300",
            item.status === "done"
              ? "bg-accent text-accent-ink"
              : item.status === "error"
                ? "bg-danger-bg text-danger"
                : "bg-tint text-brand",
          )}
        >
          {item.status === "done" ? <DrawnCheck size={18} /> : <FileTypeIcon mime={item.mime} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[14px] font-semibold">{item.name}</span>
          <span className={cn("text-xs tabular-nums", item.status === "error" ? "text-danger" : "text-ink-muted")}>
            {item.status === "error"
              ? item.error
              : item.status === "uploading"
                ? `${pct} % · ${formatBytes(item.size)}`
                : item.status === "queued"
                  ? `En attente · ${formatBytes(item.size)}`
                  : formatBytes(item.size)}
          </span>
        </span>
        {item.status === "error" && item.file ? (
          <button
            type="button"
            aria-label="Réessayer"
            onClick={onRetry}
            className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-soft hover:bg-subtle"
          >
            <RotateCw aria-hidden className="size-[18px]" strokeWidth={2} />
          </button>
        ) : null}
        {item.status !== "uploading" ? (
          <button
            type="button"
            aria-label={`Retirer ${item.name}`}
            onClick={onRemove}
            className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-danger-bg hover:text-danger"
          >
            <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
          </button>
        ) : null}
      </div>
      {item.status === "uploading" || item.status === "queued" ? (
        <div
          role="progressbar"
          aria-label={`Envoi de ${item.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full origin-left rounded-full bg-accent transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${item.progress})` }}
          />
        </div>
      ) : null}
    </li>
  );
}
