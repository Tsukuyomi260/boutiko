import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CopyButton, ShareButton } from "@/components/ui/share-buttons";
import { cn } from "@/lib/cn";
import { displayUrl } from "@/lib/links";

type LinkCardProps = {
  icon: LucideIcon;
  title: string;
  /** À quoi sert ce lien. */
  description: string;
  url: string;
  shareText: string;
  recommended?: boolean;
  /** Appelé une fois le lien copié ou partagé. */
  onShared?: () => void;
};

/** Un lien à donner aux clients : son usage, son adresse, « Copier » et « Partager ». */
export function LinkCard({ icon: Icon, title, description, url, shareText, recommended, onShared }: LinkCardProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3.5 rounded-card border border-line-strong p-4">
      <div className="flex items-start gap-3.5">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[15px]", recommended ? "bg-brand text-white" : "bg-tint text-brand")}>
          <Icon aria-hidden className="size-[21px]" strokeWidth={1.9} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="text-base font-semibold tracking-[-0.02em]">{title}</strong>
            {recommended ? (
              <Badge tone="accent" className="h-[22px] px-2 text-[11.5px]">
                Conseillé
              </Badge>
            ) : null}
          </span>
          <span className="text-sm text-pretty text-ink-muted">{description}</span>
        </div>
      </div>
      <span className="truncate rounded-[14px] bg-canvas px-4 py-2.5 text-sm font-medium select-all">{displayUrl(url)}</span>
      <div className="grid grid-cols-2 gap-2.5">
        <CopyButton value={url} label="Copier" variant={recommended ? "primary" : "secondary"} onDone={onShared} />
        <ShareButton url={url} text={shareText} onDone={onShared} />
      </div>
    </section>
  );
}
