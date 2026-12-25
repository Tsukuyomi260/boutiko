"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { BuyButtonStyle } from "@/lib/buy-button";

/** `size` : hauteur, largeur, marges et taille du texte. */
type Common = { anim: BuyButtonStyle; children: ReactNode; size?: string; icon?: ReactNode; hideArrow?: boolean };

/**
 * Bouton d'achat aux couleurs de la boutique, avec l'animation choisie par le vendeur.
 * Au clic, l'animation de départ joue pendant la navigation.
 */
export function BuyButton(props: Common & ({ href: string } | { type: "submit" | "button"; disabled?: boolean; onClick?: () => void })) {
  const [go, setGo] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const launch = () => {
    setGo(false);
    // Relance l'animation même sur deux clics rapprochés.
    requestAnimationFrame(() => setGo(true));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setGo(false), 700);
  };

  // Sans `cn` : sa bibliothèque pèserait sur chaque page de vente.
  const cls = `buy-btn pressable flex items-center justify-center gap-2.5 rounded-full font-bold text-white transition-[filter] hover:brightness-110 disabled:opacity-90 ${props.size ?? "h-14 w-full px-6 text-[16.5px]"}`;
  const content = (
    <>
      {props.icon}
      {props.children}
      {props.hideArrow ? null : <ArrowRight aria-hidden className="buy-arrow size-5" strokeWidth={2.4} />}
    </>
  );
  const shared = { "data-anim": props.anim, "data-go": go ? "1" : undefined, style: { background: "var(--store)" } } as const;

  if ("href" in props) {
    return (
      // Page de paiement chargée d'avance : elle s'ouvre au toucher, même si le réseau faiblit.
      <Link href={props.href} prefetch className={cls} onClick={launch} {...shared}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type={props.type}
      disabled={props.disabled}
      className={cls}
      onClick={() => {
        launch();
        props.onClick?.();
      }}
      {...shared}
    >
      {content}
    </button>
  );
}
