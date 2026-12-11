import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fetch as proxiedFetch, ProxyAgent } from 'undici';
import type { Env } from '../config/env.js';

/*
 * Client de l'API Money Fusion / FusionPay (docs.moneyfusion.net).
 * L'adresse de l'API (MONEYFUSION_API_URL) est propre au compte et tient lieu de clé :
 * ne jamais la journaliser. Seules les IP déclarées dans l'application Money Fusion
 * peuvent créer un paiement. L'acheteur paie sur la page hébergée renvoyée (url).
 */

const STATUS_URL = 'https://pay.moneyfusion.net/paiementNotif';
/** Création d'un paiement : au-delà, Money Fusion est considéré indisponible. */
const CREATE_TIMEOUT_MS = 12_000;

/** NOT_PAID : « no paid » (rien de payé pour l'instant). Expiration : voir payments/routing.ts. */
export type MoneyFusionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'NOT_PAID';

export class MoneyFusionError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number,
  ) {
    super(message);
  }
}

export type MoneyFusionPayment = {
  /** Montant en unités entières (F CFA). */
  amount: number;
  /** Libellé de l'article affiché sur la page Money Fusion. */
  label: string;
  /** Numéro local de l'acheteur (sans indicatif). */
  phone: string;
  name: string;
  orderId: string;
  paymentId: string;
  returnUrl: string;
  webhookUrl: string;
};

export type MoneyFusionDetail = {
  status: MoneyFusionStatus;
  /** Frais Money Fusion (unités entières), null si inconnus. */
  fee: number | null;
  /** Moyen utilisé par l'acheteur (« orange », « mtn »…), null si inconnu. */
  method: string | null;
};

/** Statuts Money Fusion → statuts Boutiko. */
export function mapMoneyFusionStatus(raw: unknown): MoneyFusionStatus {
  const s = String(raw ?? '').toLowerCase().trim();
  if (s === 'paid') return 'SUCCESS';
  if (s === 'failure' || s === 'failed' || s === 'cancelled' || s === 'canceled') return 'FAILED';
  if (s === 'no paid' || s === 'no_paid' || s === 'nopaid') return 'NOT_PAID';
  return 'PENDING';
}

/** Événements de webhook → statut, null si l'événement n'est pas un statut final. */
export function mapMoneyFusionEvent(event: unknown): 'SUCCESS' | 'FAILED' | null {
  const e = String(event ?? '');
  if (e === 'payin.session.completed') return 'SUCCESS';
  if (e === 'payin.session.cancelled') return 'FAILED';
  return null;
}

@Injectable()
export class MoneyFusionClient {
  private readonly log = new Logger('MoneyFusion');
  private readonly apiUrl: string;
  /**
   * Proxy à IP fixe (Money Fusion n'accepte que des IP uniques déclarées, Render n'a que
   * des plages partagées). Utilisé pour la création des paiements seulement.
   */
  private readonly proxy: ProxyAgent | null;

  constructor(config: ConfigService<Env, true>) {
    this.apiUrl = config.get('MONEYFUSION_API_URL', { infer: true });
    const proxyUrl = config.get('MONEYFUSION_PROXY_URL', { infer: true });
    this.proxy = proxyUrl ? new ProxyAgent(proxyUrl) : null;
  }

  get configured(): boolean {
    return Boolean(this.apiUrl);
  }

  /** Crée le paiement : renvoie le jeton de suivi et la page de paiement de l'acheteur. */
  async createPayment(p: MoneyFusionPayment): Promise<{ token: string; url: string }> {
    if (!this.configured) throw new MoneyFusionError('Money Fusion non configuré', 503);
    const body = {
      totalPrice: p.amount,
      article: [{ [p.label.slice(0, 80) || 'Commande']: p.amount }],
      personal_Info: [{ orderId: p.orderId, paymentId: p.paymentId }],
      numeroSend: p.phone,
      nomclient: p.name.slice(0, 80),
      return_url: p.returnUrl,
      webhook_url: p.webhookUrl,
    };
    // Délai court : en cas de panne, SasPay prend le relais sans faire attendre l'acheteur.
    const data = await this.call('POST', this.apiUrl, body, true, CREATE_TIMEOUT_MS);
    const token = typeof data.token === 'string' ? data.token : '';
    const url = typeof data.url === 'string' ? data.url : '';
    if (data.statut !== true || !token || !url.startsWith('https://')) {
      throw new MoneyFusionError(String(data.message ?? 'Paiement refusé par Money Fusion'), 400);
    }
    return { token, url };
  }

  /** Statut à jour d'un paiement (source de vérité : les webhooks ne sont pas signés). */
  async detail(token: string): Promise<MoneyFusionDetail> {
    if (!/^[A-Za-z0-9_-]{4,100}$/.test(token)) throw new MoneyFusionError('Jeton invalide', 400);
    const data = await this.call('GET', `${STATUS_URL}/${encodeURIComponent(token)}`);
    const d = (data.data ?? {}) as Record<string, unknown>;
    if (data.statut !== true || d.statut === undefined) throw new MoneyFusionError(String(data.message ?? 'Paiement introuvable'), 404);
    const fee = Number(d.frais);
    return {
      status: mapMoneyFusionStatus(d.statut),
      fee: Number.isFinite(fee) && fee >= 0 ? fee : null,
      method: typeof d.moyen === 'string' && d.moyen ? d.moyen : null,
    };
  }

  private async call(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    viaProxy = false,
    timeoutMs = 25_000,
  ): Promise<Record<string, unknown>> {
    const init = {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    };
    let res: { ok: boolean; status: number; text(): Promise<string> };
    try {
      res = viaProxy && this.proxy ? await proxiedFetch(url, { ...init, dispatcher: this.proxy }) : await fetch(url, init);
    } catch (e) {
      this.log.warn(`Money Fusion injoignable (${method}) : ${(e as Error).message}`);
      throw new MoneyFusionError('Money Fusion injoignable', 503);
    }
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Réponse non JSON (page d'erreur) : on garde le début pour le diagnostic.
      data = { message: text.slice(0, 200) };
    }
    if (!res.ok) {
      const message = String(data.message ?? `HTTP ${res.status}`);
      this.log.warn(`Money Fusion ${method} HTTP ${res.status} : ${message.slice(0, 200)}`);
      throw new MoneyFusionError(message, res.status);
    }
    return data;
  }
}
