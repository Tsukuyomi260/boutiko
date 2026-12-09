"use client";

import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/cn";
import { saveShowOtherProducts } from "../actions";

/** Pages produit : afficher les autres produits de la boutique en bas (désactivé par défaut). */
export function OtherProductsToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function toggle() {
    if (busy) return;
    const next = !on;
    setOn(next);
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await saveShowOtherProducts(next);
    setBusy(false);
    if (!res.ok) {
      setOn(!next);
      setError(res.error);
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <section aria-labelledby="pages-produit" className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
      <h2 id="pages-produit" className="text-[15px] font-bold">
        Pages produit
      </h2>
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-brand">
          <LayoutGrid className="size-[18px]" strokeWidth={2} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span id="other-products-label" className="text-sm font-semibold">
            Afficher mes autres produits
          </span>
          <span className="text-[13px] leading-snug text-ink-muted">
            En bas de chaque page produit, montre jusqu&apos;à 4 autres produits de votre boutique. Désactivé : le client ne voit que le produit
            partagé.
          </span>
          {saved ? <span className="text-xs font-semibold text-brand-2">Enregistré</span> : null}
          {error ? <span className="text-xs text-danger">{error}</span> : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="other-products-label"
          disabled={busy}
          onClick={() => void toggle()}
          className={cn("relative mt-1 h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-70", on ? "bg-brand" : "bg-line-strong")}
        >
          <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-transform", on ? "translate-x-[18px]" : "translate-x-0.5")} />
        </button>
      </div>
    </section>
  );
}
