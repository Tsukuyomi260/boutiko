import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/*
 * Client de l'API SasPay (docs.saspay.me). Montants en chaîne décimale ("5000.00"),
 * réponses enveloppées { success, data } ou { success: false, error: { message, code } }.
 */

export type SaspayStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';

export class SaspayError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly httpStatus: number,
  ) {
    super(message);
  }
}

export type SoftpayInput = {
  amount: string;
  currency: string;
  country: string;
  description: string;
  customer: { email: string; first_name: string; last_name: string; phone: string };
  network: string;
  metadata: Record<string, string>;
  otp?: string;
  return_url?: string;
  /** DEDUCTED : l'acheteur paie le prix affiché, les frais sont retirés du montant reversé. */
  fee_charge_mode?: 'ADD_ON' | 'DEDUCTED';
};

export type SoftpayResult = {
  id: string;
  status: SaspayStatus;
  /** Non vide : l'acheteur doit être redirigé (carte, certains réseaux). */
  checkoutUrl: string | null;
  instructions: string[];
};

export type TransactionDetail = {
  id: string;
  status: SaspayStatus;
  reference: string | null;
  /** Dernier message d'erreur connu (tentatives, journal des statuts). */
  errorMessage: string | null;
  errorCode: string | null;
};

@Injectable()
export class SaspayClient {
  private readonly log = new Logger('SaspayClient');
  private readonly baseUrl: string;
  private readonly key: string;

  constructor(config: ConfigService<Env, true>) {
    this.baseUrl = config.get('SASPAY_API_URL', { infer: true });
    this.key = config.get('SASPAY_SECRET_KEY', { infer: true });
  }

  get configured(): boolean {
    return Boolean(this.key);
  }

  get isLive(): boolean {
    return this.key.startsWith('sk_live_');
  }

  async softpay(input: SoftpayInput, idempotencyKey: string): Promise<SoftpayResult> {
    const body = await this.request('POST', '/payments/softpay/', input, idempotencyKey);
    const d = unwrap(body);
    return {
      id: String(d.id),
      status: (d.status as SaspayStatus) ?? 'PENDING',
      checkoutUrl: typeof d.checkout_url === 'string' && d.checkout_url ? d.checkout_url : null,
      instructions: Array.isArray(d.instructions) ? d.instructions.map(String) : [],
    };
  }

  /** Statut à jour (SasPay revérifie auprès de l'opérateur si PENDING). */
  async verify(paymentId: string): Promise<SaspayStatus> {
    const d = unwrap(await this.request('GET', `/payments/${encodeURIComponent(paymentId)}/verify/`));
    return (d.status as SaspayStatus) ?? 'PENDING';
  }

  /** Détail d'une transaction, avec le motif d'échec s'il y en a un. */
  async transaction(id: string): Promise<TransactionDetail> {
    const d = unwrap(await this.request('GET', `/transactions/${encodeURIComponent(id)}/`));
    const attempts = Array.isArray(d.attempts) ? (d.attempts as Record<string, unknown>[]) : [];
    const logs = Array.isArray(d.status_logs) ? (d.status_logs as Record<string, unknown>[]) : [];
    const failed = [...attempts].reverse().find((a) => a.error_message || a.error_code);
    const failLog = [...logs].reverse().find((l) => ['FAILED', 'CANCELLED'].includes(String(l.to_status)) && l.reason);
    return {
      id: String(d.id),
      status: (d.status as SaspayStatus) ?? 'PENDING',
      reference: (d.reference as string) ?? null,
      errorMessage: (failed?.error_message as string) || (failLog?.reason as string) || null,
      errorCode: (failed?.error_code as string) || null,
    };
  }

  private async request(method: 'GET' | 'POST', path: string, body?: unknown, idempotencyKey?: string): Promise<unknown> {
    if (!this.key) throw new SaspayError('Paiement non configuré.', 'not_configured', 503);
    const headers: Record<string, string> = { Authorization: `Bearer ${this.key}`, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
        signal: AbortSignal.timeout(25_000),
      });
    } catch (e) {
      this.log.warn(`${method} ${path} injoignable : ${(e as Error).message}`);
      throw new SaspayError('Le service de paiement ne répond pas.', 'unreachable', 503);
    }

    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || (json && json.success === false)) {
      const err = (json?.error ?? json) as Record<string, unknown> | null;
      const message = typeof err?.message === 'string' ? err.message : `Erreur SasPay (${res.status})`;
      const code = typeof err?.code === 'string' ? err.code : null;
      this.log.warn(`${method} ${path} → ${res.status} ${code ?? ''} ${message}`);
      throw new SaspayError(message, code, res.status);
    }
    return json;
  }
}

/** Les réponses sont parfois enveloppées ({ data: … }), parfois directes. */
function unwrap(body: unknown): Record<string, unknown> {
  const b = (body ?? {}) as Record<string, unknown>;
  return (b.data && typeof b.data === 'object' ? b.data : b) as Record<string, unknown>;
}
