"use client";

import { useRef, useState } from "react";
import { File as FileIcon, FileArchive, FileAudio, FileText, FileVideo, RotateCw, Trash2, Upload } from "lucide-react";
import { DrawnCheck } from "@/components/ui/button";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { formatBytes, safeFileName } from "@/lib/products";
import { uploadErrorMessage, uploadWithProgress } from "@/lib/upload";
import { addProductFile, removeProductFile } from "../actions";

export type ExistingFile = { id: string; name: string; size: number; mime: string };
/** Fichiers prêts et envoi en cours, pour activer « Continuer » et remplir l'aperçu. */
export type FileStatus = { files: ExistingFile[]; busy: boolean };

type UploadItem = {
  key: string;
  id?: string;
  name: string;
  size: number;
  mime: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  /** Envoi raté, ou fichier qui n'a pas pu être retiré. */
  error?: string;
  file?: File;
};

type FileManagerProps = {
  storeId: string;
  productId: string;
  initial?: ExistingFile[];
  onStatus?: (s: FileStatus) => void;
};

/**
 * Fichiers livrés à l'acheteur (stockage privé).
 * Envoi un par un avec progression : plus fiable en 3G.
 */
export function FileManager({ storeId, productId, initial = [], onStatus }: FileManagerProps) {
  const [items, setItems] = useState<UploadItem[]>(() =>
    initial.map((f) => ({ key: f.id, id: f.id, name: f.name, size: f.size, mime: f.mime, progress: 1, status: "done" })),
  );
  const [dragging, setDragging] = useState(false);
  // Les envois durent plusieurs rendus : la liste à jour est gardée ici.
  const latest = useRef(items);
  const queue = useRef<Promise<void>>(Promise.resolve());

  function change(fn: (list: UploadItem[]) => UploadItem[]) {
    const before = summary(latest.current);
    latest.current = fn(latest.current);
    setItems(latest.current);
    const after = summary(latest.current);
    // La progression d'un envoi ne change ni la liste des fichiers prêts, ni l'état « en cours ».
    if (after.busy !== before.busy || after.files.map((f) => f.id).join() !== before.files.map((f) => f.id).join()) onStatus?.(after);
  }
  const patch = (key: string, p: Partial<UploadItem>) => change((list) => list.map((f) => (f.key === key ? { ...f, ...p } : f)));

  async function uploadOne(item: UploadItem) {
    // Retiré de la liste pendant qu'il attendait son tour.
    if (!item.file || !latest.current.some((f) => f.key === item.key)) return;
    patch(item.key, { status: "uploading", progress: 0, error: undefined });
    const path = `${storeId}/${productId}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(item.name)}`;
    try {
      await uploadWithProgress({ bucket: "product-files", path, file: item.file, onProgress: (p) => patch(item.key, { progress: p }) });
      const res = await callAction(addProductFile({ productId, path, fileName: item.name, mimeType: item.mime || null, size: item.size }));
      if (!res.ok) throw new Error(res.error);
      patch(item.key, { status: "done", progress: 1, id: res.data.id, file: undefined });
    } catch (e) {
      patch(item.key, { status: "error", error: e instanceof Error && !("reason" in e) ? e.message : uploadErrorMessage(e) });
    }
  }

  function enqueue(item: UploadItem) {
    queue.current = queue.current.then(() => uploadOne(item));
  }

  function add(list: FileList | null) {
    if (!list?.length) return;
    const added: UploadItem[] = Array.from(list).map((file) => ({
      key: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      mime: file.type,
      progress: 0,
      status: "queued",
      file,
    }));
    change((prev) => [...prev, ...added]);
    added.forEach(enqueue);
  }

  async function remove(item: UploadItem) {
    const at = latest.current.findIndex((f) => f.key === item.key);
    change((list) => list.filter((f) => f.key !== item.key));
    if (!item.id) return;
    const res = await callAction(removeProductFile({ fileId: item.id }));
    // Toujours en ligne : l'acheteur le recevrait encore, donc il revient à sa place.
    if (!res.ok) change((list) => [...list.slice(0, at), { ...item, error: "Pas retiré. Vérifiez votre connexion puis réessayez." }, ...list.slice(at)]);
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
        className={cn(
          "pressable flex cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-[1.5px] border-dashed bg-canvas px-5 text-center hover:border-brand has-focus-visible:border-brand has-focus-visible:ring-4 has-focus-visible:ring-brand/14",
          items.length ? "py-6" : "py-10",
          dragging ? "border-brand bg-tint" : "border-field",
        )}
      >
        <span className="mb-2 flex size-14 items-center justify-center rounded-[19px] bg-tint-strong text-brand">
          <Upload aria-hidden className="size-6" strokeWidth={1.9} />
        </span>
        <span className="text-[17px] font-semibold tracking-[-0.02em]">{items.length ? "Ajouter d'autres fichiers" : "Choisir des fichiers"}</span>
        <span className="text-[14.5px] text-ink-muted">
          PDF, ZIP, MP3, vidéo… plusieurs à la fois<span className="max-lg:hidden">, ou déposez-les ici</span>.
        </span>
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {items.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {items.map((f) => (
            <FileRow key={f.key} item={f} onRemove={() => void remove(f)} onRetry={() => enqueue(f)} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function summary(items: UploadItem[]): FileStatus {
  return {
    files: items.flatMap((f) => (f.status === "done" && f.id ? [{ id: f.id, name: f.name, size: f.size, mime: f.mime }] : [])),
    busy: items.some((f) => f.status === "uploading" || f.status === "queued"),
  };
}

function FileTypeIcon({ mime }: { mime: string }) {
  const props = { "aria-hidden": true, className: "size-[21px]", strokeWidth: 1.8 } as const;
  if (mime === "application/pdf" || mime.startsWith("text/")) return <FileText {...props} />;
  if (mime.includes("zip") || mime.includes("compressed") || mime.includes("rar")) return <FileArchive {...props} />;
  if (mime.startsWith("audio/")) return <FileAudio {...props} />;
  if (mime.startsWith("video/")) return <FileVideo {...props} />;
  return <FileIcon {...props} />;
}

const rowButton = "pressable flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted";

function FileRow({ item, onRemove, onRetry }: { item: UploadItem; onRemove: () => void; onRetry: () => void }) {
  const pct = Math.round(item.progress * 100);
  const waiting = item.status === "uploading" || item.status === "queued";
  return (
    <li className="flex flex-col gap-2.5 rounded-[20px] border border-line-strong bg-white p-3 motion-safe:animate-rise">
      <div className="flex items-center gap-3.5">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-[15px] transition-colors duration-300",
            item.status === "done" ? "bg-accent text-accent-ink" : item.status === "error" ? "bg-danger-bg text-danger" : "bg-tint text-brand",
          )}
        >
          {item.status === "done" ? <DrawnCheck size={19} /> : <FileTypeIcon mime={item.mime} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold tracking-[-0.01em]">{item.name}</span>
          <span className={cn("text-[13.5px]", item.error ? "font-medium text-danger" : "text-ink-muted")}>
            {item.error ? item.error : item.status === "uploading" ? `${pct} % de ${formatBytes(item.size)}` : item.status === "queued" ? "En attente" : formatBytes(item.size)}
          </span>
        </span>
        {item.status === "error" && item.file ? (
          <button type="button" aria-label={`Réessayer ${item.name}`} title="Réessayer" onClick={onRetry} className={cn(rowButton, "hover:bg-line hover:text-ink")}>
            <RotateCw aria-hidden className="size-5" strokeWidth={1.9} />
          </button>
        ) : null}
        {item.status !== "uploading" ? (
          <button type="button" aria-label={`Retirer ${item.name}`} title="Retirer" onClick={onRemove} className={cn(rowButton, "hover:bg-danger-bg hover:text-danger")}>
            <Trash2 aria-hidden className="size-5" strokeWidth={1.8} />
          </button>
        ) : null}
      </div>
      {waiting ? (
        <div role="progressbar" aria-label={`Envoi de ${item.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mx-1 mb-1 h-1.5 overflow-hidden rounded-full bg-line-strong">
          <div className="h-full origin-left rounded-full bg-brand transition-transform duration-300 ease-out" style={{ transform: `scaleX(${item.progress})` }} />
        </div>
      ) : null}
    </li>
  );
}
