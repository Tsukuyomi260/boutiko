import { endOfDay } from "@/lib/dates";
import { formatMoneyShort } from "@/lib/format";
import { parsePrice } from "@/lib/products";

export type PromoType = "percent" | "fixed";

export const PROMO_CODE_MAX = 32;

/** Met en forme un code pendant la frappe : « noël 10 » → « NOEL10 ». */
export function cleanPromoCode(typed: string): string {
  return typed
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, PROMO_CODE_MAX);
}

/** « −10 % » ou « −1 000 F » */
export function promoLabel(type: PromoType, value: number, currency: string): string {
  return `−${type === "percent" ? `${value}\u00a0%` : formatMoneyShort(value, currency)}`;
}

/** Prix après la réduction, arrondi comme au paiement (API : `quotePromo`). */
export function priceWithPromo(price: number, type: PromoType, value: number): number {
  const off = type === "percent" ? Math.round((price * value) / 100) : value;
  return price - Math.min(off, price);
}

/** La saisie, telle quelle. */
export type PromoInput = {
  code: string;
  type: PromoType;
  value: string;
  /** Vide : tous les produits. */
  productId: string;
  /** Vide : sans limite. */
  maxUses: string;
  /** Dernier jour, « 2026-12-31 ». Vide : sans fin. */
  endsAt: string;
};

export type PromoField = "code" | "value" | "maxUses" | "endsAt";
export type PromoRefusal = { ok: false; error: string; field?: PromoField };
type CheckedPromo = { code: string; type: PromoType; value: number; maxUses: number | null; endsAt: string | null };

const MAX_USES = 1_000_000;

/** Vérifie la saisie : dans le navigateur pour répondre tout de suite, puis sur le serveur. */
export function checkPromo(input: PromoInput, currency: string, timeZone: string): { ok: true; promo: CheckedPromo } | PromoRefusal {
  const refuse = (error: string, field: PromoField): PromoRefusal => ({ ok: false, error, field });

  const type = input.type === "fixed" ? "fixed" : "percent";
  const value = type === "percent" ? Number(input.value) : parsePrice(String(input.value), currency);
  if (!value) return refuse("Indiquez la réduction.", "value");
  if (type === "percent" && (!Number.isInteger(value) || value < 1 || value > 100)) return refuse("Choisissez entre 1 et 100\u00a0%.", "value");

  const code = cleanPromoCode(String(input.code));
  if (code.length < 3) return refuse("3 lettres ou chiffres au minimum.", "code");

  const maxUses = input.maxUses ? Number(input.maxUses) : null;
  if (maxUses != null && !(Number.isInteger(maxUses) && maxUses >= 1 && maxUses <= MAX_USES)) return refuse("Entre 1 et 1 000 000.", "maxUses");

  const end = input.endsAt ? endOfDay(String(input.endsAt), timeZone) : null;
  if (end && !(end.getTime() > Date.now())) return refuse("Choisissez un jour à venir.", "endsAt");

  return { ok: true, promo: { code, type, value, maxUses, endsAt: end?.toISOString() ?? null } };
}
