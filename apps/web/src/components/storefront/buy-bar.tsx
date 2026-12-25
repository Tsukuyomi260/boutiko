"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Barre d'achat du téléphone. Elle apparaît quand aucun élément `data-hide-buy-bar`
 * (boutons « Acheter », pied de page) n'est à l'écran : jamais deux boutons à la fois.
 */
export function BuyBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<boolean>();

  useEffect(() => {
    const shell = bar.current?.closest("[data-sf-shell]");
    if (!shell) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        setShown(visible.size === 0);
      },
      { threshold: 0.6 },
    );
    shell.querySelectorAll("[data-hide-buy-bar]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={bar}
      data-shown={shown}
      inert={shown === false}
      // Avant le chargement du script : visible sur les petits écrans, où le bouton est sous la pliure.
      className="fixed inset-x-0 bottom-0 z-30 translate-y-full border-t border-line-strong bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-300 ease-out data-[shown=false]:translate-y-full data-[shown=true]:translate-y-0 lg:hidden [@media(max-height:700px)]:translate-y-0"
    >
      <div className="mx-auto flex max-w-[640px] items-center gap-3">{children}</div>
    </div>
  );
}
