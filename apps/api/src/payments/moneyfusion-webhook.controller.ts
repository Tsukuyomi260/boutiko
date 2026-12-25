import { Body, Controller, Get, Head, HttpCode, Logger, Post } from '@nestjs/common';
import { Public } from '../auth/auth.guard.js';
import { mapMoneyFusionEvent } from '../moneyfusion/moneyfusion.client.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { PaymentsService } from './payments.service.js';

type MoneyFusionWebhook = { event?: string; tokenPay?: string };

/**
 * Webhooks Money Fusion : https://boutiko-api.onrender.com/webhooks/moneyfusion
 * Money Fusion ne signe pas ses notifications : on ne leur fait jamais confiance telles
 * quelles. Le jeton sert à retrouver le paiement, puis le statut est redemandé à Money Fusion.
 * Réponse toujours 200 (Money Fusion renvoie plusieurs fois le même événement).
 */
@Public()
@Controller('webhooks')
export class MoneyFusionWebhookController {
  private readonly log = new Logger('MoneyFusionWebhook');

  constructor(
    private readonly payments: PaymentsService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('moneyfusion')
  @Head('moneyfusion')
  ping() {
    return { ok: true };
  }

  @Post('moneyfusion')
  @HttpCode(200)
  async receive(@Body() body: MoneyFusionWebhook) {
    const token = typeof body?.tokenPay === 'string' ? body.tokenPay.trim() : '';
    const event = String(body?.event ?? '').slice(0, 60);
    if (!/^[A-Za-z0-9_-]{4,100}$/.test(token)) return { received: true, ignored: true };

    // Journal (idempotent) : utile pour le support, sans valeur de preuve.
    await this.supabase.admin
      .from('webhook_events')
      .upsert(
        { provider: 'moneyfusion', event_id: `${event}:${token}`, event_type: event, payload: body, signature_valid: false },
        { onConflict: 'provider,event_id', ignoreDuplicates: true },
      );

    // Événement intermédiaire (« pending ») : rien à faire, le statut final suivra.
    if (!mapMoneyFusionEvent(event)) return { received: true };

    try {
      const result = await this.payments.confirmMoneyFusion(token);
      if (result === 'unknown') this.log.warn(`Webhook Money Fusion ${event} : aucun paiement pour ce jeton.`);
      await this.supabase.admin
        .from('webhook_events')
        .update({ processed_at: new Date().toISOString(), last_error: result === 'unknown' ? 'payment_not_found' : null })
        .eq('provider', 'moneyfusion')
        .eq('event_id', `${event}:${token}`);
    } catch (e) {
      // Le rattrapage toutes les 10 min reprendra ce paiement.
      this.log.error(`Webhook Money Fusion ${event} : ${(e as Error).message}`);
    }
    return { received: true };
  }
}
