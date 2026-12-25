import "server-only";
import { createHash } from "node:crypto";

/*
 * API de conversion Meta (événements envoyés par le serveur).
 * Plus fiable que le pixel seul : bloqueurs de pub, navigateurs iOS, connexions
 * coupées. Quand un événement part des deux côtés (Purchase), le même event_id
 * permet à Meta de le compter une seule fois.
 *
 * https://developers.facebook.com/docs/marketing-api/conversions-api
 */

export const META_GRAPH_VERSION = "v24.0";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export type CapiUser = {
  email?: string | null;
  /** Numéro complet avec indicatif pays (229…). */
  phone?: string | null;
  /** Code pays ISO (BJ, CI…). */
  country?: string | null;
  externalId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  /** Cookies _fbp / _fbc du navigateur de l'acheteur. */
  fbp?: string | null;
  fbc?: string | null;
};

export type CapiEvent = {
  name: string;
  /** Identifiant partagé avec le pixel pour éviter les doublons. */
  id: string;
  /** Secondes depuis 1970. Par défaut : maintenant. */
  time?: number;
  sourceUrl?: string | null;
  user: CapiUser;
  custom?: Record<string, unknown>;
};

export type CapiResult = { ok: true; received: number } | { ok: false; error: string };

/** Données acheteur normalisées puis hachées, comme Meta l'exige. */
function userData(u: CapiUser) {
  const data: Record<string, unknown> = {};
  const email = u.email?.trim().toLowerCase();
  if (email) data.em = [sha256(email)];
  const phone = u.phone?.replace(/\D/g, "").replace(/^00/, "");
  if (phone) data.ph = [sha256(phone)];
  const country = u.country?.trim().toLowerCase();
  if (country && /^[a-z]{2}$/.test(country)) data.country = [sha256(country)];
  if (u.externalId) data.external_id = [sha256(u.externalId)];
  if (u.ip) data.client_ip_address = u.ip;
  if (u.userAgent) data.client_user_agent = u.userAgent;
  if (u.fbp) data.fbp = u.fbp;
  if (u.fbc) data.fbc = u.fbc;
  return data;
}

export async function sendCapiEvents(input: {
  pixelId: string;
  token: string;
  testEventCode?: string | null;
  events: CapiEvent[];
}): Promise<CapiResult> {
  const body = {
    data: input.events.map((e) => ({
      event_name: e.name,
      event_time: e.time ?? Math.floor(Date.now() / 1000),
      event_id: e.id,
      action_source: "website",
      event_source_url: e.sourceUrl ?? undefined,
      user_data: userData(e.user),
      custom_data: e.custom,
    })),
    test_event_code: input.testEventCode || undefined,
    // Jeton dans le corps, pas dans l'adresse : il n'apparaît pas dans les journaux.
    access_token: input.token,
  };

  try {
    const res = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(input.pixelId)}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as { events_received?: number; error?: { message?: string; code?: number } } | null;
    if (!res.ok || !json || json.error) return { ok: false, error: explainMetaError(json?.error) };
    return { ok: true, received: json.events_received ?? 0 };
  } catch {
    return { ok: false, error: "Meta ne répond pas. Réessayez dans un instant." };
  }
}

function explainMetaError(err?: { message?: string; code?: number }): string {
  if (!err) return "Réponse inattendue de Meta.";
  if (err.code === 190) return "Jeton d'accès invalide ou expiré. Générez-en un nouveau dans le Gestionnaire d'événements.";
  if (err.code === 100) return "Identifiant du pixel incorrect, ou jeton créé pour un autre pixel.";
  if (err.code === 10 || err.code === 200) return "Ce jeton n'a pas l'autorisation d'envoyer des événements à ce pixel.";
  return `Meta a refusé l'envoi\u00a0: ${err.message ?? "erreur inconnue"}`;
}

/* ─── Événements de vente ─────────────────────────────────────────────────── */

/** Motifs d'échec de paiement, transmis à Meta dans l'événement PaymentFailed. */
export const PAYMENT_FAILURE_REASONS = {
  insufficient_funds: "Solde insuffisant",
  cancelled: "Annulé par l'acheteur",
  timeout: "Pas de validation à temps",
  declined: "Refusé par l'opérateur ou la banque",
  invalid_number: "Numéro ou carte invalide",
  limit_exceeded: "Plafond dépassé",
  technical: "Erreur technique",
  unknown: "Motif inconnu",
} as const;
export type PaymentFailureReason = keyof typeof PAYMENT_FAILURE_REASONS;

type SaleInput = {
  orderId: string;
  /** Montant en unités monétaires (F CFA, euros), pas en centimes. */
  value: number;
  currency: string;
  productIds: string[];
  productNames: string[];
  paymentMethod?: string | null;
  sourceUrl?: string | null;
  user: CapiUser;
};

/** Vente terminée. event_id = commande : identique côté pixel (page de remerciement). */
export function purchaseEvent(s: SaleInput): CapiEvent {
  return {
    name: "Purchase",
    id: `order_${s.orderId}`,
    sourceUrl: s.sourceUrl,
    user: s.user,
    custom: {
      value: s.value,
      currency: s.currency,
      content_ids: s.productIds,
      content_name: s.productNames.join(", "),
      content_type: "product",
      num_items: s.productIds.length,
      order_id: s.orderId,
      payment_method: s.paymentMethod ?? undefined,
    },
  };
}

/** Paiement échoué, avec son motif (événement personnalisé « PaymentFailed »). */
export function paymentFailedEvent(s: SaleInput & { attemptId: string; reason: PaymentFailureReason; detail?: string | null }): CapiEvent {
  return {
    name: "PaymentFailed",
    id: `payfail_${s.attemptId}`,
    sourceUrl: s.sourceUrl,
    user: s.user,
    custom: {
      value: s.value,
      currency: s.currency,
      content_ids: s.productIds,
      content_name: s.productNames.join(", "),
      content_type: "product",
      order_id: s.orderId,
      payment_method: s.paymentMethod ?? undefined,
      failure_reason: s.reason,
      failure_label: PAYMENT_FAILURE_REASONS[s.reason],
      failure_detail: s.detail ?? undefined,
    },
  };
}
