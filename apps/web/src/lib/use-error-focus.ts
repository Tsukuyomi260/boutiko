import { useEffect, type RefObject } from "react";

/** Après un refus, amène à l'écran le premier champ à corriger (ou le message) et y place le curseur. */
export function useErrorFocus(form: RefObject<HTMLElement | null>, error: unknown) {
  useEffect(() => {
    if (!error) return;
    const target = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid], [data-form-error]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [form, error]);
}
