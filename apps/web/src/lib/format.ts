/**
 * Formatage des montants. Les montants circulent en unités minimales
 * (bigint/number côté base) : XOF/XAF = 1 F, EUR/USD = 1 centime.
 */

const MINOR_UNITS: Record<string, number> = {
  XOF: 0,
  XAF: 0,
  GNF: 0,
  CDF: 2,
  NGN: 2,
  GHS: 2,
  EUR: 2,
  USD: 2,
};

/** Espace insécable : garde « 482 500 » et « F » sur la même ligne. */
const NBSP = " ";
/** Espace fine insécable produite par Intl en français. */
const NARROW_NBSP = / /g;

export function minorUnit(currency: string): number {
  return MINOR_UNITS[currency] ?? 2;
}

/**
 * Intl utilise l'espace fine insécable (U+202F), absente de Plus Jakarta Sans :
 * on la remplace par l'espace insécable classique (U+00A0).
 */
function fixSpaces(s: string) {
  return s.replace(NARROW_NBSP, NBSP);
}

const formatters = new Map<string, Intl.NumberFormat>();

function moneyFormatter(currency: string, compact: boolean) {
  const key = `${currency}:${compact}`;
  let f = formatters.get(key);
  if (!f) {
    const digits = minorUnit(currency);
    f = new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      minimumFractionDigits: compact ? 0 : digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, f);
  }
  return f;
}

/** 482500 XOF → « 482 500 F CFA » */
export function formatMoney(amountMinor: number, currency = "XOF"): string {
  const value = amountMinor / 10 ** minorUnit(currency);
  // Intl écrit « FCFA » en Afrique centrale et « F CFA » en Afrique de l'Ouest : une seule écriture partout.
  return fixSpaces(moneyFormatter(currency, false).format(value)).replace("FCFA", `F${NBSP}CFA`);
}

/** Version courte pour les espaces réduits : 482500 XOF → « 482 500 F » */
export function formatMoneyShort(amountMinor: number, currency = "XOF"): string {
  if (currency === "XOF" || currency === "XAF") {
    return `${formatNumber(amountMinor)}${NBSP}F`;
  }
  return fixSpaces(moneyFormatter(currency, true).format(amountMinor / 10 ** minorUnit(currency)));
}

/** Sépare le nombre de son unité, pour l'afficher plus petite : « 482 500 » et « F CFA ». */
export function moneyParts(amountMinor: number, currency = "XOF", short = false): { number: string; unit: string } {
  const text = short ? formatMoneyShort(amountMinor, currency) : formatMoney(amountMinor, currency);
  const m = /^(.*\d)\s(\D+)$/.exec(text);
  return m ? { number: m[1], unit: m[2] } : { number: text, unit: "" };
}

/** Graduations d'un axe : « 45 000 », puis « 1,5 M » à partir du million pour rester court. */
export function formatAxis(amountMinor: number, currency?: string): string {
  const value = currency ? amountMinor / 10 ** minorUnit(currency) : amountMinor;
  return value >= 1_000_000 ? `${formatNumber(Math.round(value / 100_000) / 10)}${NBSP}M` : formatNumber(value);
}

const numberFormatter = new Intl.NumberFormat("fr-FR");

export function formatNumber(value: number): string {
  return fixSpaces(numberFormatter.format(value));
}

/** « 1 vente », « 1 204 ventes » */
export function plural(count: number, word: string): string {
  return `${formatNumber(count)} ${word}${count > 1 ? "s" : ""}`;
}

/** 0.73 → « 73 % », 0.024 → « 2,4 % » */
export function formatPercent(ratio: number): string {
  const pct = ratio * 100;
  return `${formatNumber(pct < 10 ? Math.round(pct * 10) / 10 : Math.round(pct))}${NBSP}%`;
}

/** 0.18 → « +18 % », -0.04 → « −4 % » */
export function formatTrend(ratio: number): string {
  const pct = Math.round(ratio * 100);
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
  return `${sign}${Math.abs(pct)}${NBSP}%`;
}
