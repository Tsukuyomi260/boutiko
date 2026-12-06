import { Controller, HttpCode, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/auth.guard.js';
import { InternalGuard } from '../payments/internal.guard.js';
import { formatMoney } from '../payments/money.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { tg, TelegramService } from './telegram.service.js';

/**
 * Alertes Telegram des retraits, appelées par l'app web après chaque changement de statut
 * (demande, annulation, validation, envoi, refus). Le statut est relu en base : rien n'est cru sur parole.
 */
@Public()
@UseGuards(InternalGuard)
@Controller('notify')
export class PayoutNotifyController {
  constructor(
    private readonly telegram: TelegramService,
    private readonly supabase: SupabaseService,
  ) {}

  @Post('payout/:id')
  @HttpCode(200)
  async payout(@Param('id') id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException();
    const { data: p } = await this.supabase.admin
      .from('payouts')
      .select('id, store_id, amount, currency, status, destination, rejection_reason, stores(name)')
      .eq('id', id)
      .maybeSingle();
    if (!p) throw new NotFoundException();

    const amount = tg(formatMoney(Number(p.amount), p.currency));
    const d = (p.destination ?? {}) as { phone?: string; network?: string; holder_name?: string };
    const to = tg([d.network, d.phone].filter(Boolean).join(' · '));
    const store = tg((p.stores as unknown as { name: string } | null)?.name ?? 'Boutique');

    // Les vendeurs ne reçoivent sur Telegram que leurs ventes ; seule l'alerte admin part ici.
    if (p.status === 'requested') {
      await this.telegram.notifyAdmin(`🔔 <b>Retrait à traiter</b> · ${amount}\n${store}\nVers ${to} (${tg(d.holder_name ?? '')})`);
    }
    return { ok: true };
  }
}
