"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { BuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";

type Common = { anim: BuyButtonStyle; children: ReactNode; className?: string; icon?: ReactNode; hideArrow?: boolean };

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

  const cls = cn(
    "buy-btn pressable flex h-[54px] w-full items-center justify-center gap-2 rounded-[12px] px-5 text-base font-bold text-white transition-[filter] hover:brightness-110 disabled:opacity-90",
    props.className,
  );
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
      <Link href={props.href} className={cls} onClick={launch} {...shared}>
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
