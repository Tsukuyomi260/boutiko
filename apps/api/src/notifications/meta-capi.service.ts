import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

/*
 * API de conversion Meta, côté serveur : ventes et échecs, même si le navigateur
 * de l'acheteur bloque le pixel. event_id identique au pixel → pas de doublon.
 * Même logique que apps/web/src/lib/meta/capi.ts.
 */

const GRAPH_VERSION = 'v24.0';
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export type CapiBuyer = {
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
};

export type CapiEvent = {
  name: string;
  id: string;
  sourceUrl?: string | null;
  buyer: CapiBuyer;
  custom: Record<string, unknown>;
};

@Injectable()
export class MetaCapiService {
  private readonly log = new Logger('MetaCapi');

  constructor(private readonly supabase: SupabaseService) {}

  /** Envoie si la boutique a un pixel ET un jeton. N'échoue jamais : un souci Meta ne bloque pas une vente. */
  async send(storeId: string, event: CapiEvent): Promise<void> {
    try {
      const db = this.supabase.admin;
      const [{ data: store }, { data: secrets }] = await Promise.all([
        db.from('stores').select('meta_pixel_id').eq('id', storeId).maybeSingle(),
        db.from('store_secrets').select('meta_capi_token').eq('store_id', storeId).maybeSingle(),
      ]);
      const pixelId = store?.meta_pixel_id as string | null;
      const token = secrets?.meta_capi_token as string | null;
      if (!pixelId || !token) return;

      const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          data: [
            {
              event_name: event.name,
              event_time: Math.floor(Date.now() / 1000),
              event_id: event.id,
              action_source: 'website',
              event_source_url: event.sourceUrl ?? undefined,
              user_data: userData(event.buyer),
              custom_data: event.custom,
            },
          ],
          access_token: token,
        }),
      });
      if (!res.ok) this.log.warn(`Meta a refusé ${event.name} (${res.status}) pour la boutique ${storeId}`);
    } catch (e) {
      this.log.warn(`Envoi Meta impossible : ${(e as Error).message}`);
    }
  }
}

function userData(b: CapiBuyer) {
  const d: Record<string, unknown> = {};
  const email = b.email?.trim().toLowerCase();
  if (email) d.em = [sha256(email)];
  const phone = b.phone?.replace(/\D/g, '');
  if (phone) d.ph = [sha256(phone)];
  const country = b.country?.trim().toLowerCase();
  if (country && /^[a-z]{2}$/.test(country)) d.country = [sha256(country)];
  if (b.ip) d.client_ip_address = b.ip;
  if (b.userAgent) d.client_user_agent = b.userAgent;
  if (b.fbp) d.fbp = b.fbp;
  if (b.fbc) d.fbc = b.fbc;
  return d;
}
