const MINOR: Record<string, number> = { XOF: 0, XAF: 0, GNF: 0, CDF: 2, NGN: 2, GHS: 2, EUR: 2, USD: 2 };

export const minorUnit = (currency: string) => MINOR[currency] ?? 2;

/** 5000 XOF → « 5 000 F CFA ». Montant en unités minimales. */
export function formatMoney(amountMinor: number, currency: string): string {
  const value = amountMinor / 10 ** minorUnit(currency);
  const n = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: minorUnit(currency) }).format(value).replace(/ /g, ' ');
  const label = currency === 'XOF' || currency === 'XAF' ? 'F CFA' : currency;
  return `${n} ${label}`;
}
