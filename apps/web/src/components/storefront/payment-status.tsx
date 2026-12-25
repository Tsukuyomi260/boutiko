import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { DrawnCheck, LoadingDots } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { PayNetwork } from "@/lib/payment-networks";
import { NetworkTile } from "./network-logo";

type StatusPanelProps = {
  visual: ReactNode;
  title: string;
  /** « h1 » quand le panneau est toute la page. */
  titleAs?: "h1" | "h2";
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/** Où en est le paiement : une image, une phrase, quoi faire. */
export function StatusPanel({ visual, title, titleAs: Title = "h2", children, actions, className }: StatusPanelProps) {
  return (
    <section className={cn("flex flex-col items-center gap-5 rounded-panel border border-line-strong bg-white p-3.5 pb-6 text-center motion-safe:animate-fade-in sm:p-5 sm:pb-8", className)}>
      {visual}
      <div className="flex max-w-[440px] flex-col items-center gap-2 px-1.5">
        <Title className="text-[23px] leading-tight font-bold tracking-[-0.035em] text-balance lg:text-[26px]">{title}</Title>
        {children}
      </div>
      {actions ? <div className="flex w-full max-w-[400px] flex-col gap-2.5 px-1.5">{actions}</div> : null}
    </section>
  );
}

/** Texte courant d'un panneau. */
export const StatusText = ({ children }: { children: ReactNode }) => <p className="text-base leading-relaxed text-pretty text-ink-soft">{children}</p>;

/** « ••• En attente… » : la page travaille toute seule. */
export function StatusWaiting({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mt-1 flex items-center gap-2.5 text-[15px] font-medium text-ink-muted">
      <LoadingDots className="text-brand" />
      {children}
    </p>
  );
}

/** Grande icône sur fond teinté : `danger` pour un échec, `success` pour un paiement reçu. */
export function StatusIcon({ icon: Icon, tone = "store" }: { icon?: LucideIcon; tone?: "store" | "danger" | "success" }) {
  return (
    <span
      className={cn(
        "mt-5 flex size-[76px] items-center justify-center rounded-full motion-safe:animate-pop",
        { store: "bg-tint text-brand", danger: "bg-danger-bg text-danger", success: "bg-accent text-accent-ink" }[tone],
      )}
    >
      {Icon ? <Icon aria-hidden className="size-9" strokeWidth={1.8} /> : <DrawnCheck size={38} />}
    </span>
  );
}

/** Le téléphone de l'acheteur avec la demande de son opérateur : il voit ce qu'il doit attendre. */
export function PhonePrompt({ network, total }: { network: PayNetwork; total: string }) {
  return (
    <div aria-hidden className="flex h-[212px] w-full justify-center overflow-hidden rounded-card bg-tint pt-6">
      <div className="w-[214px] rounded-t-[34px] border-[7px] border-b-0 border-dark bg-white px-2.5 pt-2.5">
        <span className="mx-auto mb-3 block h-[5px] w-14 rounded-full bg-dark" />
        <div className="flex flex-col items-center rounded-[20px] border border-line-strong px-3 pt-3.5 pb-4 motion-safe:animate-rise">
          <NetworkTile network={network} size={38} />
          <span className="mt-1.5 text-[13px] font-medium text-ink-muted">{network.label}</span>
          <span className="text-[19px] leading-tight font-bold tracking-[-0.03em]">{total}</span>
          <span className="mt-3 flex gap-2.5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="size-3 rounded-full bg-brand motion-safe:animate-pin" style={{ animationDelay: `${i * 260}ms` }} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
