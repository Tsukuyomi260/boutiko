import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { SupabaseService } from '../supabase/supabase.service.js';

export type StoreEvent = 'sale' | 'failure' | 'payout';

/** Échappe le texte pour le mode HTML de Telegram. */
export const tg = (s: string | number | null | undefined) =>
  String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/**
 * Bot Telegram : alertes des vendeurs (ventes, échecs, retraits) et de l'administrateur.
 * N'échoue jamais : une notification manquée ne doit pas bloquer une vente.
 */
@Injectable()
export class TelegramService implements OnModuleInit {
  private readonly log = new Logger('Telegram');
  private readonly token: string;
  private readonly secret: string;
  private readonly adminChat: string;
  private readonly apiUrl: string;
  readonly username: string;

  constructor(
    config: ConfigService<Env, true>,
    private readonly supabase: SupabaseService,
  ) {
    this.token = config.get('TELEGRAM_BOT_TOKEN', { infer: true });
    this.secret = config.get('TELEGRAM_WEBHOOK_SECRET', { infer: true });
    this.adminChat = config.get('TELEGRAM_ADMIN_CHAT_ID', { infer: true });
    this.apiUrl = config.get('PUBLIC_API_URL', { infer: true });
    this.username = config.get('TELEGRAM_BOT_USERNAME', { infer: true });
  }

  get configured() {
    return Boolean(this.token);
  }

  get webhookSecret() {
    return this.secret;
  }

  /** Déclare l'adresse du webhook auprès de Telegram au démarrage (idempotent). */
  async onModuleInit() {
    if (!this.token || !this.secret) return;
    const res = await this.call('setWebhook', {
      url: `${this.apiUrl}/webhooks/telegram`,
      secret_token: this.secret,
      allowed_updates: ['message'],
      drop_pending_updates: false,
    });
    if (res) this.log.log('Webhook Telegram enregistré.');
  }

  async send(chatId: number | string, html: string): Promise<boolean> {
    const res = await this.call('sendMessage', { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true });
    return Boolean(res);
  }

  /** Alerte un vendeur si son Telegram est relié et si ce type d'alerte est activé. */
  async notifyStore(storeId: string, event: StoreEvent, html: string): Promise<void> {
    if (!this.token) return;
    const { data } = await this.supabase.admin
      .from('store_notification_settings')
      .select('telegram_chat_id, notify_sales, notify_failures, notify_payouts')
      .eq('store_id', storeId)
      .maybeSingle();
    if (!data?.telegram_chat_id) return;
    const enabled = event === 'sale' ? data.notify_sales : event === 'failure' ? data.notify_failures : data.notify_payouts;
    if (enabled) await this.send(data.telegram_chat_id as number, html);
  }

  async notifyAdmin(html: string): Promise<void> {
    if (this.token && this.adminChat) await this.send(this.adminChat, html);
  }

  private async call(method: string, body: Record<string, unknown>): Promise<unknown> {
    if (!this.token) return null;
    try {
      const res = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: unknown; description?: string } | null;
      if (!json?.ok) {
        this.log.warn(`Telegram ${method} refusé : ${json?.description ?? res.status}`);
        return null;
      }
      return json.result ?? true;
    } catch (e) {
      this.log.warn(`Telegram ${method} impossible : ${(e as Error).message}`);
      return null;
    }
  }
}
