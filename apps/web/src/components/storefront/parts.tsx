import { FileArchive, FileAudio, FileImage, FileText, FileVideo, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Icône sur une teinte claire de la couleur de la boutique. */
export function StoreTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-[var(--store-tint)] text-[var(--store)]", className)}>
      <Icon aria-hidden className="size-[21px]" strokeWidth={1.9} />
    </span>
  );
}

/** Numéro d'une étape ou d'une leçon. */
export function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--store-tint)] text-sm font-bold text-ink">
      {n}
    </span>
  );
}

/** Icône d'un fichier d'après son format. */
export function fileIcon(mime: string | null): LucideIcon {
  if (!mime) return FileText;
  if (mime.startsWith("image/")) return FileImage;
  if (mime.startsWith("audio/")) return FileAudio;
  if (mime.startsWith("video/")) return FileVideo;
  if (/zip|rar|7z|tar|compressed/.test(mime)) return FileArchive;
  return FileText;
}
