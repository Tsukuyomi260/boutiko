"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Copy, Dices, Plus, Tag, Trash2, X } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { currencySuffix, formatPriceTyping } from "@/lib/products";
import { createPromo, deletePromo, setPromoActive } from "./actions";

export type PromoItem = {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  productId: string | null;
  productName: string | null;
  maxUses: number | null;
  usedCount: number;
  endsAt: string | null;
  /** Calculé côté serveur. */
  expired: boolean;
  active: boolean;
};

type Errors = Partial<Record<"code" | "value" | "maxUses" | "endsAt", string>>;

const randomCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => chars[b % chars.length]).join("");
};

export function PromoManager({ items, products, currency }: { items: PromoItem[]; products: { id: string; name: string }[]; currency: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("");
  const [productId, setProductId] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  function openForm() {
    setCode(randomCode());
    setType("percent");
    setValue("");
    setProductId("");
    setMaxUses("");
    setEndsAt("");
    setErrors({});
    setBanner(null);
    dialog.current?.showModal();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBanner(null);
    setState("loading");
    const res = await createPromo({ code, type, value, productId: productId || null, maxUses, endsAt });
    if (!res.ok) {
      setState("idle");
      if (res.field) setErrors({ [res.field]: res.error });
      else setBanner(res.error);
      return;
    }
    setState("success");
    router.refresh();
    setTimeout(() => {
      setState("idle");
      dialog.current?.close();
    }, 600);
  }

  async function toggle(p: PromoItem) {
    setBusyId(p.id);
    await setPromoActive(p.id, !p.active);
    router.refresh();
    setBusyId(null);
  }

  async function remove(p: PromoItem) {
    if (!confirm(`Supprimer le code ${p.code} ?`)) return;
    setBusyId(p.id);
    await deletePromo(p.id);
    router.refresh();
    setBusyId(null);
  }

  async function copy(c: string) {
    await navigator.clipboard.writeText(c).catch(() => {});
    setCopied(c);
    setTimeout(() => setCopied(null), 1500);
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Codes promo</h1>
        <Button onClick={openForm}>
          <Plus aria-hidden className="turn" strokeWidth={2.4} />
          <span className="hidden sm:inline">Nouveau code</span>
          <span className="sm:hidden">Nouveau</span>
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
            <Tag aria-hidden className="size-6" strokeWidth={1.8} />
          </span>
          <strong className="text-base font-semibold">Pas encore de code promo</strong>
          <p className="max-w-[360px] text-sm text-ink-muted">
            Offrez une réduction à vos abonnés : « BIENVENUE » pour −10 %, un code pour une promo flash, un code pour un partenaire…
          </p>
          <Button className="mt-1" onClick={openForm}>
            <Plus aria-hidden className="turn" strokeWidth={2.4} />
            Créer un code
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => {
            const expired = p.expired;
            const exhausted = p.maxUses != null && p.usedCount >= p.maxUses;
            const live = p.active && !expired && !exhausted;
            return (
              <li
                key={p.id}
                className={cn("flex flex-col gap-3 rounded-panel border border-line-strong bg-white p-4 transition-opacity", !live && "opacity-70", busyId === p.id && "pointer-events-none opacity-50")}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void copy(p.code)}
                    title="Copier le code"
                    className="pressable flex items-center gap-2 rounded-[8px] border border-dashed border-line-strong bg-sidebar px-2.5 py-1.5 font-mono text-[15px] font-bold tracking-wider"
                  >
                    {p.code}
                    <Copy aria-hidden className="size-3.5 text-ink-muted" />
                  </button>
                  <span className="text-[22px] leading-none font-bold text-brand tabular-nums">
                    {p.type === "percent" ? `−${p.value} %` : `−${formatMoney(p.value, currency)}`}
                  </span>
                </div>
                {copied === p.code ? <span className="text-xs font-semibold text-brand-2">Code copié</span> : null}
                <dl className="flex flex-col gap-1 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-muted">Produit</dt>
                    <dd className="truncate font-medium">{p.productName ?? "Tous les produits"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-muted">Utilisations</dt>
                    <dd className="font-medium tabular-nums">
                      {p.usedCount}
                      {p.maxUses != null ? ` / ${p.maxUses}` : ""}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-muted">Fin</dt>
                    <dd className="font-medium">
                      {p.endsAt ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(p.endsAt)) : "Sans limite"}
                    </dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
                    <span
                      role="switch"
                      aria-checked={p.active}
                      tabIndex={0}
                      onClick={() => void toggle(p)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          void toggle(p);
                        }
                      }}
                      className={cn("relative h-6 w-10 rounded-full transition-colors", p.active ? "bg-brand" : "bg-line-strong")}
                    >
                      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-transform", p.active ? "translate-x-[18px]" : "translate-x-0.5")} />
                    </span>
                    {expired ? "Expiré" : exhausted ? "Épuisé" : p.active ? "Actif" : "En pause"}
                  </label>
                  <button
                    type="button"
                    onClick={() => void remove(p)}
                    aria-label={`Supprimer ${p.code}`}
                    className="pressable flex size-9 items-center justify-center rounded-field text-ink-muted hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <dialog
        ref={dialog}
        aria-label="Nouveau code promo"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[20px] bg-white p-0 text-ink backdrop:bg-ink/40 open:motion-safe:animate-sheet-up sm:m-auto sm:max-w-[460px] sm:rounded-panel"
      >
        <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4 px-4 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-5">
          <div className="flex items-center justify-between">
            <strong className="text-[17px] font-bold">Nouveau code promo</strong>
            <button type="button" aria-label="Fermer" onClick={() => dialog.current?.close()} className="pressable -mr-2 flex size-10 items-center justify-center rounded-field text-ink-muted hover:bg-subtle">
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="flex items-end gap-2">
            <Field
              label="Code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32))}
              error={errors.code}
              autoCapitalize="characters"
              spellCheck={false}
              className="flex-1 [&_input]:font-mono [&_input]:tracking-wider"
            />
            <Button variant="secondary" onClick={() => setCode(randomCode())} aria-label="Générer un code" className={errors.code ? "mb-6" : ""}>
              <Dices aria-hidden strokeWidth={2} />
            </Button>
          </div>

          <div role="radiogroup" aria-label="Type de réduction" className="grid grid-cols-2 gap-1 rounded-field bg-subtle p-1">
            {(
              [
                ["percent", "Pourcentage"],
                ["fixed", "Montant"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={type === v}
                onClick={() => {
                  setType(v);
                  setValue("");
                }}
                className={cn("pressable h-10 rounded-[8px] text-sm", type === v ? "bg-white font-semibold" : "font-medium text-ink-muted")}
              >
                {label}
              </button>
            ))}
          </div>

          <Field
            label={type === "percent" ? "Réduction" : "Montant de la réduction"}
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(type === "percent" ? e.target.value.replace(/\D/g, "").slice(0, 3) : formatPriceTyping(e.target.value, currency))}
            suffix={type === "percent" ? "%" : currencySuffix(currency)}
            error={errors.value}
            placeholder={type === "percent" ? "10" : "1 000"}
          />

          <SelectField label="Produit concerné" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Tous les produits</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Utilisations max."
              inputMode="numeric"
              placeholder="Illimité"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value.replace(/\D/g, "").slice(0, 7))}
              error={errors.maxUses}
            />
            <Field label="Valable jusqu'au" type="date" min={today} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} error={errors.endsAt} />
          </div>

          {banner ? <p role="alert" className="rounded-field bg-danger-bg px-3 py-2.5 text-[13px] text-danger">{banner}</p> : null}

          <Button type="submit" size="lg" state={state}>
            Créer le code
          </Button>
        </form>
      </dialog>
    </>
  );
}
