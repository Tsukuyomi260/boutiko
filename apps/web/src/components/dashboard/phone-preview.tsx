"use client";

import { Eye } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

type PhonePreviewProps = {
  note: string;
  children: ReactNode;
  className?: string;
  /** Zone qui défile dans le téléphone. */
  screenRef?: Ref<HTMLDivElement>;
  screenStyle?: CSSProperties;
};

/** Ordinateur : un téléphone à côté du formulaire, avec ce que verra l'acheteur. */
export function PhonePreview({ note, children, className, screenRef, screenStyle }: PhonePreviewProps) {
  return (
    <aside aria-label="Aperçu client" className={cn("flex flex-col items-center gap-5 rounded-panel bg-tint-strong px-4 pt-7 pb-8 short:gap-3 short:pt-4 short:pb-4", className)}>
      <div className="flex flex-col items-center text-center">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.02em]">
          <Eye aria-hidden className="size-5" strokeWidth={1.9} />
          Aperçu client
        </h2>
        <p className="text-sm text-ink-soft short:hidden">{note}</p>
      </div>
      <div className="[container-type:size] min-h-0 w-[326px] flex-1 overflow-hidden rounded-[50px] border-[9px] border-dark bg-white">
        <div ref={screenRef} style={screenStyle} className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden">
          {children}
        </div>
      </div>
    </aside>
  );
}

/** Téléphone : bouton « Aperçu » qui ouvre la même page par-dessus le formulaire. */
export function PreviewButton({ children, className }: { children: ReactNode; className?: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className={cn("h-[46px] pr-[18px] pl-3.5 text-sm", className)}
        onClick={() => {
          setOpen(true);
          sheet.current?.showModal();
        }}
      >
        <Eye aria-hidden strokeWidth={1.9} />
        Aperçu
      </Button>
      <Sheet ref={sheet} title="Aperçu client" description="Ce que voit l'acheteur sur son téléphone." onClose={() => setOpen(false)}>
        {open ? <div className="overflow-hidden rounded-card border border-line-strong">{children}</div> : null}
      </Sheet>
    </>
  );
}
