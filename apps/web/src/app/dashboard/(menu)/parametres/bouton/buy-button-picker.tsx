"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DrawnCheck, LoadingDots } from "@/components/ui/button";
import { Choice, ChoiceMark } from "@/components/ui/choice";
import { FormAlert } from "@/components/ui/form-alert";
import { BUY_BUTTON_STYLES, type BuyButtonStyle } from "@/lib/buy-button";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/cn";
import { useErrorFocus } from "@/lib/use-error-focus";
import { saveBuyButtonStyle } from "../actions";
import { BUTTON_GRID } from "../shared";

/** Animation du bouton d'achat : chaque choix montre l'effet du clic et s'enregistre tout seul. */
export function BuyButtonPicker({ initial, color }: { initial: BuyButtonStyle; color: string }) {
  const [value, setValue] = useState(initial);
  const [step, setStep] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string>();
  const form = useRef<HTMLDivElement>(null);
  useErrorFocus(form, error);
  /** Aperçu en train de jouer l'animation du clic. */
  const [played, setPlayed] = useState<BuyButtonStyle>();

  const saved = useRef(initial);
  const latest = useRef(initial);
  const timers = useRef<{ play?: ReturnType<typeof setTimeout>; done?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => {
    const t = timers.current;
    return () => {
      clearTimeout(t.play);
      clearTimeout(t.done);
    };
  }, []);

  function play(style: BuyButtonStyle) {
    setPlayed(undefined);
    // Relance l'animation même sur deux clics rapprochés.
    requestAnimationFrame(() => setPlayed(style));
    clearTimeout(timers.current.play);
    timers.current.play = setTimeout(() => setPlayed(undefined), 700);
  }

  async function choose(style: BuyButtonStyle) {
    play(style);
    if (style === latest.current) return;
    latest.current = style;
    setValue(style);
    setError(undefined);
    setStep("saving");
    clearTimeout(timers.current.done);
    const res = await callAction(saveBuyButtonStyle(style));
    if (res.ok) saved.current = style;
    // Un autre choix a été fait entre-temps : c'est lui qui compte.
    if (latest.current !== style) return;
    if (!res.ok) {
      latest.current = saved.current;
      setValue(saved.current);
      setStep("idle");
      return setError(res.error);
    }
    setStep("saved");
    timers.current.done = setTimeout(() => setStep("idle"), 1800);
  }

  return (
    <div ref={form} className="flex flex-col gap-3 lg:gap-4">
      {error ? <FormAlert>{error}</FormAlert> : null}
      <div role="radiogroup" aria-label="Animation du bouton d'achat" className={BUTTON_GRID} style={{ "--store": color } as CSSProperties}>
        {BUY_BUTTON_STYLES.map((s) => {
          const active = value === s.value;
          return (
            // `onClick` plutôt que `onChange` : toucher le choix en cours rejoue l'effet.
            <Choice key={s.value} name="animation" value={s.value} checked={active} readOnly onClick={() => void choose(s.value)} className="flex-col items-stretch rounded-card p-2 lg:rounded-[26px]">
              <span aria-hidden className={cn("flex h-[104px] items-center justify-center overflow-hidden rounded-[18px] px-3 lg:h-[118px] lg:rounded-[20px]", active ? "bg-white" : "bg-canvas")}>
                <span
                  data-anim={s.value}
                  data-go={played === s.value ? "1" : undefined}
                  className="buy-btn flex h-12 items-center gap-2 rounded-full bg-[var(--store)] px-5 text-[15px] font-bold text-white"
                >
                  Acheter
                  <ArrowRight className="buy-arrow size-[18px]" strokeWidth={2.4} />
                </span>
              </span>
              <span className="flex items-start justify-between gap-2 px-2 pt-3 pb-2">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15.5px] font-semibold tracking-[-0.015em]">{s.label}</span>
                  <span className="text-[13.5px] leading-snug text-pretty text-ink-muted">{s.description}</span>
                </span>
                {active && step === "saving" ? (
                  <LoadingDots className="mt-2 shrink-0 text-brand [&>span]:size-[5px]" />
                ) : active && step === "saved" ? (
                  <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-brand text-white">
                    <DrawnCheck size={14} />
                  </span>
                ) : (
                  <ChoiceMark checked={active} />
                )}
              </span>
            </Choice>
          );
        })}
      </div>
      <p role="status" className="px-1 text-sm text-ink-muted">
        {step === "saved" ? "Enregistré\u00a0: vos clients voient déjà ce bouton." : "Votre choix s'enregistre tout seul."}
      </p>
    </div>
  );
}
