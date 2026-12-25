import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const sectionTitle = "text-[31px] leading-[1.08] font-semibold tracking-[-0.04em] text-balance lg:text-[46px]";

/** Section de la page d'accueil : titre, phrase courte, contenu. */
export function Section({ id, title, intro, className, children }: { id?: string; title: string; intro?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-[1240px] scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24", className)}>
      <div className="flex max-w-[680px] flex-col gap-3 px-1 lg:gap-4">
        <h2 className={sectionTitle}>{title}</h2>
        {intro ? <p className="text-[16.5px] leading-normal text-pretty text-ink-soft lg:text-lg">{intro}</p> : null}
      </div>
      <div className="mt-8 lg:mt-12">{children}</div>
    </section>
  );
}
