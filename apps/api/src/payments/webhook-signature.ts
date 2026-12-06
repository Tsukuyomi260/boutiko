import { createHmac, timingSafeEqual } from 'node:crypto';

/** Écart toléré entre l'horloge SasPay et la nôtre (anti-rejeu). */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/**
 * Signature SasPay : HMAC-SHA256 (hex minuscule) de « <timestamp>.<corps brut> ».
 * Le corps doit être les octets exacts reçus, jamais un JSON resérialisé.
 */
export function isValidSaspaySignature(
  rawBody: Buffer,
  signature: string | undefined,
  timestamp: string | undefined,
  secret: string,
  now = Date.now(),
): boolean {
  if (!secret || !signature || !timestamp || !/^\d{9,11}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
