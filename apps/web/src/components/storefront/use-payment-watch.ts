import { useEffect, useEffectEvent, useState } from "react";
import { pollOrder, type Failure } from "@/app/boutique/actions";

export type OrderRef = { id: string; token: string };
export type Settled = { status: "paid" | "failed"; failure: Failure | null };

const POLL_MS = 3000;
/** Réponse reçue mais page toujours là (affichage pas encore à jour) : on redemande, moins souvent. */
const AGAIN_MS = 10_000;
const SLOW_MS = 60_000;
const STOP_MS = 5 * 60_000;

/**
 * Suit un paiement jusqu'à sa conclusion : toutes les 3 s, et tout de suite quand l'acheteur
 * revient sur la page (il était dans l'application de son opérateur). Passer `null` pour arrêter.
 * `phase` : « slow » après une minute, « stopped » quand on arrête de demander.
 */
export function usePaymentWatch(order: OrderRef | null, onSettled: (result: Settled) => void) {
  const [phase, setPhase] = useState<"waiting" | "slow" | "stopped">("waiting");
  const [round, setRound] = useState(0);
  const settled = useEffectEvent(onSettled);

  useEffect(() => {
    if (!order) return;
    const { id, token } = order;
    const started = Date.now();
    let over = false;
    let asking = false;
    let timer: ReturnType<typeof setTimeout>;

    async function ask() {
      if (over || asking) return;
      asking = true;
      // Réseau coupé (fréquent pendant la validation) : on redemandera au tour suivant.
      const res = await pollOrder(id, token).catch(() => null);
      asking = false;
      if (over) return;
      const status = res?.ok ? res.status : "pending";
      if (res?.ok && status !== "pending") settled({ status, failure: res.failure });
      const waited = Date.now() - started;
      if (waited > STOP_MS) return setPhase("stopped");
      if (waited > SLOW_MS) setPhase("slow");
      clearTimeout(timer);
      timer = setTimeout(() => void ask(), status === "pending" ? POLL_MS : AGAIN_MS);
    }

    const onReturn = () => {
      if (document.visibilityState === "visible") void ask();
    };
    timer = setTimeout(() => void ask(), POLL_MS);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onReturn);
      setPhase("waiting");
    };
  }, [order, round]);

  return { phase, askAgain: () => setRound((n) => n + 1) };
}
