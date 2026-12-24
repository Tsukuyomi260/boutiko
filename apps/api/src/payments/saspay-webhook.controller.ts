import { Controller, Get, Head, Headers, HttpCode, Logger, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { Public } from '../auth/auth.guard.js';
import type { Env } from '../config/env.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { PaymentsService } from './payments.service.js';
import { isValidSaspaySignature } from './webhook-signature.js';

type WebhookBody = { event?: string; data?: { id?: string; reference?: string; status?: string; fee?: string | number; currency?: string } };

/**
 * Webhooks SasPay : https://api.boutiko.site/webhooks/saspay
 * Signature vérifiée sur le corps brut, événement stocké avant traitement (idempotence),
 * puis règlement du paiement. Toujours 200 une fois l'événement accepté, pour éviter les relances inutiles.
 */
@Public()
@Controller('webhooks')
export class SaspayWebhookController {
  private readonly log = new Logger('SaspayWebhook');
  private readonly secret: string;

  constructor(
    private readonly payments: PaymentsService,
    private readonly supabase: SupabaseService,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get('SASPAY_WEBHOOK_SECRET', { infer: true });
  }

  /** Vérification de l'adresse par SasPay (création du webhook). */
  @Get('saspay')
  @Head('saspay')
  ping() {
    return { ok: true };
  }

  @Post('saspay')
  @HttpCode(200)
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-webhook-signature') signature?: string,
    @Headers('x-webhook-timestamp') timestamp?: string,
  ) {
    const raw = req.rawBody;
    if (!raw || !isValidSaspaySignature(raw, signature, timestamp, this.secret)) {
      // Jamais traité. Mais réponse 200 : à la création d'un webhook, SasPay vérifie l'adresse
      // avec un appel signé par un secret qu'on ne connaît pas encore (format non documenté).
      // Un vrai paiement manqué ici est rattrapé par la vérification de statut côté acheteur.
      const event = (req.body as WebhookBody | undefined)?.event ?? '';
      this.log.warn(
        `Webhook SasPay non vérifié, ignoré : event=${String(event).slice(0, 40)} signature=${signature ? 'oui' : 'non'} ` +
          `timestamp=${timestamp ?? '-'} taille=${raw?.length ?? 0} secret_configuré=${this.secret ? 'oui' : 'non'}`,
      );
      return { received: true, verified: false };
    }

    const body = req.body as WebhookBody;
    const event = String(body.event ?? '');
    const txId = String(body.data?.id ?? '');
    // Seuls les statuts finaux comptent (transaction.created arrive avant même notre enregistrement).
    const FINAL = ['transaction.success', 'transaction.failed', 'transaction.cancelled'];
    if (!FINAL.includes(event) || !txId) return { received: true, ignored: true };

    const db = this.supabase.admin;
    const eventId = `${event}:${txId}`;
    const { data: stored } = await db
      .from('webhook_events')
      .upsert(
        { provider: 'saspay', event_id: eventId, event_type: event, payload: body, signature_valid: true },
        { onConflict: 'provider,event_id', ignoreDuplicates: true },
      )
      .select('id');
    // Déjà reçu : vérifier s'il a été traité, sinon on le retraite.
    const { data: row } = await db.from('webhook_events').select('id, processed_at, attempts').eq('provider', 'saspay').eq('event_id', eventId).single();
    if (!stored?.length && row?.processed_at) return { received: true, duplicate: true };

    try {
      const payment = await this.payments.paymentByReference(txId);
      if (!payment) {
        this.log.warn(`Webhook ${eventId} : aucun paiement ne correspond.`);
        await db.from('webhook_events').update({ last_error: 'payment_not_found', attempts: (row?.attempts ?? 0) + 1 }).eq('id', row?.id);
        return { received: true };
      }
      const status = event === 'transaction.success' ? 'SUCCESS' : event === 'transaction.failed' ? 'FAILED' : event === 'transaction.cancelled' ? 'CANCELLED' : 'PENDING';
      await this.payments.settle(payment.id, status);
      if (status === 'SUCCESS') await this.payments.recordProviderFee(payment.id, body.data?.fee);
      await db.from('webhook_events').update({ processed_at: new Date().toISOString(), attempts: (row?.attempts ?? 0) + 1, last_error: null }).eq('id', row?.id);
      return { received: true };
    } catch (e) {
      const message = (e as Error).message;
      this.log.error(`Webhook ${eventId} : ${message}`);
      await db.from('webhook_events').update({ last_error: message.slice(0, 500), attempts: (row?.attempts ?? 0) + 1 }).eq('id', row?.id);
      // 500 : SasPay relancera plus tard.
      throw e;
    }
  }
}
