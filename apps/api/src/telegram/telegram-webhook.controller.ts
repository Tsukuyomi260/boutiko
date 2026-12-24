import { timingSafeEqual } from 'node:crypto';
import { Body, Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { Public } from '../auth/auth.guard.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { tg, TelegramService } from './telegram.service.js';

type Update = {
  message?: { chat?: { id?: number; type?: string }; from?: { username?: string; first_name?: string }; text?: string };
};

/**
 * Webhook du bot : https://api.boutiko.site/webhooks/telegram
 *   /start <jeton>  relie la boutique (jeton créé dans Paramètres → Notifications Telegram)
 *   /start          affiche l'identifiant du chat (utile pour l'administrateur)
 *   /stop           déconnecte toutes les boutiques reliées à ce chat
 */
@Public()
@Controller('webhooks')
export class TelegramWebhookController {
  constructor(
    private readonly telegram: TelegramService,
    private readonly supabase: SupabaseService,
  ) {}

  @Post('telegram')
  @HttpCode(200)
  async receive(@Body() update: Update, @Headers('x-telegram-bot-api-secret-token') secret?: string) {
    const expected = Buffer.from(this.telegram.webhookSecret);
    const given = Buffer.from(secret ?? '');
    if (!expected.length || expected.length !== given.length || !timingSafeEqual(expected, given)) throw new ForbiddenException();

    const msg = update.message;
    const chatId = msg?.chat?.id;
    const text = (msg?.text ?? '').trim();
    if (!chatId || !text || msg?.chat?.type !== 'private') return { ok: true };

    const db = this.supabase.admin;
    const [command, arg] = text.split(/\s+/, 2);

    if (command === '/start' && arg && /^[A-Za-z0-9_-]{16,64}$/.test(arg)) {
      const { data: row } = await db
        .from('store_notification_settings')
        .select('store_id, link_token_expires_at, stores(name)')
        .eq('link_token', arg)
        .maybeSingle();
      const expired = !row?.link_token_expires_at || Date.parse(row.link_token_expires_at) < Date.now();
      if (!row || expired) {
        await this.telegram.send(chatId, 'Ce lien a expiré. Retournez dans Boutiko → Paramètres → Notifications Telegram et touchez « Connecter » de nouveau.');
        return { ok: true };
      }
      await db
        .from('store_notification_settings')
        .update({
          telegram_chat_id: chatId,
          telegram_username: msg?.from?.username ?? msg?.from?.first_name ?? null,
          telegram_linked_at: new Date().toISOString(),
          link_token: null,
          link_token_expires_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('store_id', row.store_id);
      const name = (row.stores as unknown as { name: string } | null)?.name ?? 'votre boutique';
      await this.telegram.send(
        chatId,
        `✅ <b>C'est fait !</b>\nVous recevrez ici les ventes, les paiements échoués et les retraits de <b>${tg(name)}</b>.\n\nPour arrêter : /stop`,
      );
      return { ok: true };
    }

    if (command === '/stop') {
      await db
        .from('store_notification_settings')
        .update({ telegram_chat_id: null, telegram_username: null, telegram_linked_at: null, updated_at: new Date().toISOString() })
        .eq('telegram_chat_id', chatId);
      await this.telegram.send(chatId, 'Notifications arrêtées. Vous pouvez les réactiver depuis Boutiko → Paramètres.');
      return { ok: true };
    }

    await this.telegram.send(
      chatId,
      `👋 Bonjour ! Je suis le bot <b>Boutiko</b>.\nPour recevoir vos ventes ici, ouvrez Boutiko → Paramètres → Notifications Telegram et touchez « Connecter ».\n\nIdentifiant de ce chat : <code>${chatId}</code>`,
    );
    return { ok: true };
  }
}
