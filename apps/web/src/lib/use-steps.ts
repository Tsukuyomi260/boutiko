import { useEffect, useEffectEvent, useRef, useState } from "react";

type Options = {
  /**
   * Fin de l'adresse de chaque étape, dans l'ordre : "" pour la page seule, puis « #etape-2 »…
   * « ?etape=… » seulement si aucun enregistrement ne rafraîchit la page (voir product-editor.tsx).
   */
  hrefs: readonly string[];
  /** Étape affichée à l'arrivée, à partir de 1. */
  start?: number;
  /** Saisie déjà enregistrée : après un rechargement, « retour » rouvre les étapes d'avant. Sinon on repart de `start`. */
  saved?: boolean;
  /** Formulaire terminé : « retour » appelle ceci au lieu de rouvrir une étape. */
  exit?: () => void;
  /** Appelé à chaque changement d'étape. */
  onChange?: () => void;
};

/** Étapes d'un formulaire, écrites dans l'adresse : « retour » sur le téléphone ramène à la précédente. */
export function useSteps({ hrefs, start = 1, saved, exit, onChange }: Options) {
  const [step, setStep] = useState(start);
  /** Étapes présentes dans l'historique du navigateur, sans doublon. */
  const trail = useRef([start]);

  const address = (n: number) => window.location.pathname + hrefs[n - 1];
  /** Étape écrite dans l'adresse ; 0 si aucune. */
  const written = () => hrefs.indexOf(window.location.search + window.location.hash) + 1;

  function show(next: number) {
    onChange?.();
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function go(next: number) {
    const at = trail.current.indexOf(step);
    const to = trail.current.indexOf(next);
    if (to >= 0) return window.history.go(to - at);
    trail.current = [...trail.current.slice(0, at + 1), next];
    window.history.pushState(null, "", address(next));
    show(next);
  }

  /** À l'arrivée, l'adresse peut annoncer une autre étape : page rechargée, lien tapé à la main. */
  const fixAddress = useEffectEvent(() => {
    if (!exit && !trail.current.includes(written())) window.history.replaceState(null, "", address(step));
  });

  const onPopState = useEffectEvent(() => {
    if (exit) return exit();
    const n = written();
    if (trail.current.includes(n)) return show(n);
    // Étape d'avant un rechargement : on ne sait plus ce qui l'entoure dans l'historique.
    const next = saved && n ? n : start;
    trail.current = [next];
    show(next);
  });

  useEffect(() => {
    fixAddress();
    const pop = () => onPopState();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  return { step, go };
}
