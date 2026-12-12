import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { EmailService, emailLayout } from '../notifications/email.service.js';
import { MetaCapiService, type CapiBuyer } from '../notifications/meta-capi.service.js';
import { classifyFailure, FAILURE_ADVICE, FAILURE_REASONS, type FailureReason } from '../saspay/failure.js';
import { MoneyFusionClient, MoneyFusionError } from '../moneyfusion/moneyfusion.client.js';
import { CARD_NETWORK, isKnownNetwork, PREPAY_OTP_NETWORKS, toInternational, toLocal } from '../saspay/networks.js';
import { SaspayClient, SaspayError, type SaspayStatus } from '../saspay/saspay.client.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { tg, TelegramService } from '../telegram/telegram.service.js';
import { formatMoney, minorUnit } from './money.js';
import { CircuitBreaker, moneyFusionOutcome, providerOrder, type PaymentPrimary, type Provider } from './routing.js';

export type CheckoutInput = {
  storeSlug: string;
  productSlug: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  network: string;
  otp?: string;
  /** Code promo saisi par l'acheteur (revalidé ici). */
  promoCode?: string;
  /** Pour Meta : identifiant partagé avec le pixel, cookies, adresse IP de l'acheteur. */
  tracking?: { initiateEventId?: string; fbp?: string; fbc?: string; ip?: string; userAgent?: string; sourceUrl?: string };
};

export type CheckoutStart = {
  orderId: string;
  token: string;
  status: 'pending' | 'paid' | 'failed';
  /** Carte bancaire (ou réseau sans push) : l'acheteur continue sur cette page. */
  redirectUrl: string | null;
  failure: { code: FailureReason; label: string; advice: string } | null;
};

type OrderRow = {
  id: string;
  number: number;
  store_id: string;
  customer_id: string;
  status: 'pending' | 'paid' | 'failed' | 'canceled' | 'refunded';
  currency: string;
  total_amount: number;
  access_token: string;
  country: string | null;
  tracking: Record<string, string | undefined>;
  paid_at: string | null;
  created_at: string;
};

type PaymentRow = {
  id: string;
  order_id: string;
  store_id: string;
  provider: string;
  status: 'pending' | 'succeeded' | 'failed' | 'canceled' | 'refunded';
  provider_reference: string | null;
  network: string | null;
  failure_code: string | null;
  failure_reason: string | null;
  last_checked_at: string | null;
  created_at: string;
};

/** Refus SasPay qui passent la main au prestataire suivant au lieu d'un échec. */
const FALLBACK_CODES = new Set(['no_route_available', 'card_payments_disabled', 'invalid_method', 'unreachable']);

/** Tout ce qu'il faut pour lancer le paiement chez un prestataire. */
type PayContext = {
  paymentId: string;
  order: { id: string; number: number; access_token: string };
  store: { id: string; slug: string; name: string };
  product: { name: string };
  input: { name: string; email: string; country: string; network: string; otp: string };
  phone: string;
  currency: string;
  majorAmount: number;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9-]{1,64}$/;
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

@Injectable()
export class PaymentsService {
  private readonly log = new Logger('Payments');
  private readonly rootDomain: string;
  private readonly publicApiUrl: string;
  /** Prestataire essayé en premier (PAYMENT_PRIMARY) : « auto » = choisi par réseau. */
  private readonly primary: PaymentPrimary;
  /** Money Fusion en panne : les paiements partent directement chez SasPay quelques minutes. */
  private readonly moneyFusionBreaker = new CircuitBreaker();

  constructor(
    private readonly supabase: SupabaseService,
    private readonly saspay: SaspayClient,
    private readonly moneyFusion: MoneyFusionClient,
    private readonly email: EmailService,
    private readonly meta: MetaCapiService,
    private readonly telegram: TelegramService,
    config: ConfigService<Env, true>,
  ) {
    this.rootDomain = config.get('ROOT_DOMAIN', { infer: true });
    this.publicApiUrl = config.get('PUBLIC_API_URL', { infer: true });
    this.primary = config.get('PAYMENT_PRIMARY', { infer: true });
  }

  /** Prestataires à essayer, dans l'ordre, pour ce réseau et cette devise. */
  private providersFor(network: string, currency: string): Provider[] {
    return providerOrder({
      network,
      currency,
      primary: this.primary,
      moneyFusionUsable: this.moneyFusion.configured && !this.moneyFusionBreaker.isOpen(),
      saspayConfigured: this.saspay.configured,
    });
  }

  private get db() {
    return this.supabase.admin;
  }

  storeUrl(slug: string) {
    return `https://${slug}.${this.rootDomain}`;
  }

  thankYouUrl(storeSlug: string, order: { id: string; access_token: string }) {
    return `${this.storeUrl(storeSlug)}/merci/${order.id}?t=${order.access_token}`;
  }

  /* ─── 1. Démarrer un paiement ─────────────────────────────────────────── */

  async start(raw: CheckoutInput): Promise<CheckoutStart> {
    const input = {
      storeSlug: str(raw.storeSlug, 64).toLowerCase(),
      productSlug: str(raw.productSlug, 64).toLowerCase(),
      name: str(raw.name, 120).replace(/\s+/g, ' '),
      email: str(raw.email, 200).toLowerCase(),
      phone: str(raw.phone, 30),
      country: str(raw.country, 2).toUpperCase(),
      network: str(raw.network, 40).toLowerCase(),
      otp: str(raw.otp, 12).replace(/\s/g, ''),
    };
    if (!SLUG_RE.test(input.storeSlug) || !SLUG_RE.test(input.productSlug)) throw new BadRequestException('Produit introuvable.');
    if (input.name.length < 2) throw new BadRequestException('Indiquez votre nom complet.');
    if (!EMAIL_RE.test(input.email)) throw new BadRequestException('Adresse e-mail invalide.');

    // Boutique et produit en ligne.
    const { data: store } = await this.db
      .from('stores')
      .select('id, slug, name, owner_id, status, support_email')
      .eq('slug', input.storeSlug)
      .maybeSingle();
    if (!store || store.status !== 'active') throw new NotFoundException('Boutique introuvable.');
    const { data: product } = await this.db
      .from('products')
      .select('id, name, price_amount, currency, status')
      .eq('store_id', store.id)
      .eq('slug', input.productSlug)
      .maybeSingle();
    if (!product || product.status !== 'published') throw new NotFoundException("Ce produit n'est plus en vente.");

    const subtotal = Number(product.price_amount);
    const currency = product.currency as string;
    const promo = raw.promoCode ? await this.quotePromo(store.id, product.id, subtotal, currency, raw.promoCode) : null;
    const amount = subtotal - (promo?.discount ?? 0);
    if (amount > 0 && !this.saspay.configured && !this.moneyFusion.configured)
      throw new ServiceUnavailableException('Le paiement en ligne sera disponible très bientôt.');

    const isCard = input.network === CARD_NETWORK;
    const phone = toInternational(input.country, input.phone) ?? (amount === 0 ? null : undefined);
    // Le code Orange Money n'est demandé que si SasPay doit encaisser (Money Fusion n'en a pas besoin).
    const providers = amount > 0 ? this.providersFor(input.network, currency) : [];
    if (amount > 0) {
      if (!isKnownNetwork(input.country, input.network)) throw new BadRequestException('Choisissez votre moyen de paiement.');
      if (!phone) throw new BadRequestException('Numéro de téléphone invalide.');
      if (!providers.length) throw new ServiceUnavailableException('Ce moyen de paiement est momentanément indisponible. Choisissez-en un autre.');
    }

    // Client (un par e-mail et par boutique).
    const customerId = await this.upsertCustomer(store.id, input.email, input.name, phone ?? null, input.country);

    const t = raw.tracking ?? {};
    const tracking = {
      fbp: str(t.fbp, 200) || undefined,
      fbc: str(t.fbc, 500) || undefined,
      ip: str(t.ip, 64) || undefined,
      user_agent: str(t.userAgent, 400) || undefined,
      source_url: str(t.sourceUrl, 500) || undefined,
    };

    const { data: order, error: orderError } = await this.db
      .from('orders')
      .insert({
        store_id: store.id,
        customer_id: customerId,
        currency,
        subtotal_amount: subtotal,
        discount_amount: promo?.discount ?? 0,
        total_amount: amount,
        promo_code_id: promo?.id ?? null,
        country: input.country,
        tracking,
      })
      .select('id, number, store_id, customer_id, status, currency, total_amount, access_token, country, tracking, paid_at, created_at')
      .single();
    if (orderError || !order) throw this.fail('Création de la commande impossible', orderError);

    const { error: itemError } = await this.db
      .from('order_items')
      .insert({ order_id: order.id, product_id: product.id, product_name: product.name, unit_amount: subtotal, quantity: 1 });
    if (itemError) throw this.fail('Création de la commande impossible', itemError);

    const buyer: CapiBuyer = { email: input.email, phone, country: input.country, ip: tracking.ip, userAgent: tracking.user_agent, fbp: tracking.fbp, fbc: tracking.fbc };
    const majorAmount = amount / 10 ** minorUnit(currency);
    void this.meta.send(store.id, {
      name: 'InitiateCheckout',
      id: str(t.initiateEventId, 80) || `ic_${order.id}`,
      sourceUrl: tracking.source_url,
      buyer,
      custom: { value: majorAmount, currency, content_ids: [product.id], content_name: product.name, content_type: 'product', num_items: 1 },
    });

    // Produit gratuit : pas de paiement, accès immédiat.
    if (amount === 0) {
      await this.recordSale(order.id);
      void this.afterPaid(order.id);
      return { orderId: order.id, token: order.access_token, status: 'paid', redirectUrl: null, failure: null };
    }

    const { data: payment, error: payError } = await this.db
      .from('payments')
      .insert({
        order_id: order.id,
        store_id: store.id,
        provider: providers[0],
        method: isCard ? 'card' : 'mobile_money',
        operator: input.network.split('_')[0],
        network: input.network,
        amount,
        currency,
      })
      .select('id')
      .single();
    if (payError || !payment) throw this.fail('Création du paiement impossible', payError);

    // Prestataire principal d'abord ; le suivant ne prend la main que si le précédent est indisponible.
    const ctx: PayContext = { paymentId: payment.id, order, store, product, input, phone: phone!, currency, majorAmount };
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      if (i > 0) await this.db.from('payments').update({ provider }).eq('id', payment.id);
      const hasNext = i < providers.length - 1;
      const result = provider === 'moneyfusion' ? await this.tryMoneyFusion(ctx) : await this.trySaspay(ctx, hasNext);
      if (result) return result;
    }

    // Aucun prestataire n'a pu prendre le paiement.
    await this.markFailed(payment.id, 'technical', 'Aucun prestataire disponible');
    return { orderId: order.id, token: order.access_token, status: 'failed', redirectUrl: null, failure: describe('technical') };
  }

  /**
   * Money Fusion : page de paiement hébergée, l'acheteur y est redirigé puis revient sur « merci ».
   * null : Money Fusion est indisponible (panne, proxy, IP refusée…) et le prestataire suivant doit prendre le relais.
   */
  private async tryMoneyFusion(c: PayContext): Promise<CheckoutStart | null> {
    try {
      const { token, url } = await this.moneyFusion.createPayment({
        amount: Math.round(c.majorAmount),
        label: c.product.name,
        phone: toLocal(c.input.country, c.phone),
        name: c.input.name,
        orderId: c.order.id,
        paymentId: c.paymentId,
        returnUrl: this.thankYouUrl(c.store.slug, c.order),
        webhookUrl: `${this.publicApiUrl}/webhooks/moneyfusion`,
      });
      if (this.moneyFusionBreaker.recordSuccess() === 'recovered') {
        void this.telegram.notifyAdmin('✅ <b>Money Fusion rétabli</b> · les paiements repassent par Money Fusion.');
      }
      await this.db.from('payments').update({ provider: 'moneyfusion', provider_reference: token }).eq('id', c.paymentId);
      return { orderId: c.order.id, token: c.order.access_token, status: 'pending', redirectUrl: url, failure: null };
    } catch (e) {
      if (!(e instanceof MoneyFusionError)) throw e;
      this.log.warn(`Money Fusion indisponible pour la commande ${c.order.number} : ${e.message.slice(0, 200)}`);
      await this.db.from('payments').update({ raw: { moneyfusion_error: e.message.slice(0, 300) } }).eq('id', c.paymentId);
      if (this.moneyFusionBreaker.recordFailure() === 'opened') {
        void this.telegram.notifyAdmin(
          `⚠️ <b>Money Fusion indisponible</b> · les paiements passent par SasPay pendant 5 min.\n${tg(e.message.slice(0, 200))}`,
        );
      }
      return null;
    }
  }

  /**
   * SasPay : demande de validation envoyée sur le téléphone de l'acheteur (ou page carte).
   * null : SasPay ne peut pas encaisser ce réseau et `hasNext` permet de passer la main.
   */
  private async trySaspay(c: PayContext, hasNext: boolean): Promise<CheckoutStart | null> {
    // Orange Money Côte d'Ivoire / Burkina : SasPay exige un code généré par l'acheteur.
    if (PREPAY_OTP_NETWORKS.has(c.input.network) && !/^\d{4,8}$/.test(c.input.otp)) {
      if (hasNext) return null;
      await this.markFailed(c.paymentId, 'otp_required', 'Code Orange Money manquant (paiement par SasPay)');
      return { orderId: c.order.id, token: c.order.access_token, status: 'failed', redirectUrl: null, failure: describe('otp_required') };
    }

    const [firstName, ...rest] = c.input.name.split(' ');
    try {
      const result = await this.saspay.softpay(
        {
          amount: c.majorAmount.toFixed(2),
          currency: c.currency,
          country: c.input.country,
          description: `${c.product.name} · ${c.store.name}`.slice(0, 120),
          customer: { email: c.input.email, first_name: firstName, last_name: rest.join(' ') || firstName, phone: c.phone },
          network: c.input.network,
          metadata: { order_id: c.order.id, payment_id: c.paymentId, store_id: c.store.id },
          otp: c.input.otp || undefined,
          return_url: this.thankYouUrl(c.store.slug, c.order),
          // L'acheteur paie exactement le prix affiché ; les frais de l'agrégateur sont pris sur la commission Boutiko.
          fee_charge_mode: 'DEDUCTED',
        },
        c.paymentId,
      );

      await this.db
        .from('payments')
        .update({ provider: 'saspay', provider_reference: result.id, raw: { softpay: result } })
        .eq('id', c.paymentId);

      if (result.status === 'SUCCESS') await this.settle(c.paymentId, 'SUCCESS');
      if (result.status === 'FAILED' || result.status === 'CANCELLED') await this.settle(c.paymentId, result.status);

      const status = await this.orderStatus(c.order.id);
      return {
        orderId: c.order.id,
        token: c.order.access_token,
        status,
        redirectUrl: result.checkoutUrl,
        failure: status === 'failed' ? await this.failureOf(c.paymentId) : null,
      };
    } catch (e) {
      if (!(e instanceof SaspayError)) throw e;
      // SasPay ne peut pas encaisser ce réseau : le prestataire suivant prend la main.
      if (hasNext && e.code && FALLBACK_CODES.has(e.code)) {
        this.log.warn(`SasPay ${e.code} sur ${c.input.network} : bascule (commande ${c.order.number}).`);
        await this.db.from('payments').update({ raw: { saspay_refusal: { code: e.code, message: e.message } } }).eq('id', c.paymentId);
        return null;
      }
      const code = refusalReason(e);
      await this.markFailed(c.paymentId, code, `${e.code ?? 'error'}: ${e.message}`);
      return { orderId: c.order.id, token: c.order.access_token, status: 'failed', redirectUrl: null, failure: describe(code) };
    }
  }

  /**
   * Statut à jour chez le prestataire du paiement. Money Fusion : un paiement jamais conclu
   * expire (motif « pas de validation à temps ») ; les frais sont notés au succès.
   */
  private async providerStatus(
    payment: Pick<PaymentRow, 'id' | 'provider' | 'provider_reference' | 'created_at'>,
  ): Promise<{ status: SaspayStatus; reason?: FailureReason }> {
    const ref = String(payment.provider_reference);
    if (payment.provider !== 'moneyfusion') return { status: await this.saspay.verify(ref) };
    const d = await this.moneyFusion.detail(ref);
    const outcome = moneyFusionOutcome(d.status, payment.created_at, Date.now());
    if (outcome.status === 'SUCCESS' && d.fee != null) await this.recordProviderFee(payment.id, d.fee);
    return outcome;
  }

  /**
   * Notification Money Fusion (non signée) : simple signal. Le statut est toujours
   * redemandé à Money Fusion avant de régler quoi que ce soit.
   */
  async confirmMoneyFusion(token: string): Promise<'unknown' | 'pending' | 'settled'> {
    const payment = await this.paymentByReference(token, 'moneyfusion');
    if (!payment) return 'unknown';
    if (payment.status === 'succeeded') return 'settled';
    await this.db.from('payments').update({ last_checked_at: new Date().toISOString() }).eq('id', payment.id);
    const s = await this.providerStatus(payment);
    if (s.status === 'PENDING') return 'pending';
    await this.settle(payment.id, s.status, s.reason);
    return 'settled';
  }

  /* ─── Codes promo ─────────────────────────────────────────────────────── */

  /** Vérifie un code promo pour un produit et calcule la remise (unités minimales). */
  async quotePromo(storeId: string, productId: string, subtotal: number, currency: string, rawCode: string) {
    const code = str(rawCode, 32).toUpperCase().replace(/\s/g, '');
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) throw new BadRequestException('Code promo invalide.');
    const { data: p } = await this.db
      .from('promo_codes')
      .select('id, code, type, value, currency, product_id, max_uses, used_count, starts_at, ends_at, active')
      .eq('store_id', storeId)
      .eq('code', code)
      .maybeSingle();
    const now = Date.now();
    if (!p || !p.active) throw new BadRequestException("Ce code promo n'existe pas ou n'est plus actif.");
    if (p.starts_at && Date.parse(p.starts_at) > now) throw new BadRequestException("Ce code promo n'est pas encore valable.");
    if (p.ends_at && Date.parse(p.ends_at) < now) throw new BadRequestException('Ce code promo a expiré.');
    if (p.max_uses != null && p.used_count >= p.max_uses) throw new BadRequestException('Ce code promo a déjà été utilisé le nombre de fois prévu.');
    if (p.product_id && p.product_id !== productId) throw new BadRequestException('Ce code promo ne concerne pas ce produit.');
    if (p.type === 'fixed' && p.currency !== currency) throw new BadRequestException("Ce code promo n'est pas valable dans cette devise.");
    const raw = p.type === 'percent' ? Math.round((subtotal * Number(p.value)) / 100) : Number(p.value);
    const discount = Math.min(Math.max(raw, 0), subtotal);
    const label = p.type === 'percent' ? `−${p.value} %` : `−${formatMoney(Number(p.value), currency)}`;
    return { id: p.id as string, code, discount, total: subtotal - discount, label };
  }

  /** Aperçu de la remise pour la page de paiement (avant de payer). */
  async previewPromo(storeSlug: string, productSlug: string, code: string) {
    const { data: store } = await this.db.from('stores').select('id, status').eq('slug', str(storeSlug, 64)).maybeSingle();
    if (!store || store.status !== 'active') throw new NotFoundException('Boutique introuvable.');
    const { data: product } = await this.db
      .from('products')
      .select('id, price_amount, currency, status')
      .eq('store_id', store.id)
      .eq('slug', str(productSlug, 64))
      .maybeSingle();
    if (!product || product.status !== 'published') throw new NotFoundException('Produit introuvable.');
    const q = await this.quotePromo(store.id, product.id, Number(product.price_amount), product.currency, code);
    return { code: q.code, discount: q.discount, total: q.total, label: q.label };
  }

  /* ─── 2. Suivi par l'acheteur (page d'attente, page de remerciement) ──── */

  async status(orderId: string, token: string) {
    const order = await this.orderFor(orderId, token);
    const payment = await this.latestPayment(order.id);

    // Toujours en attente : on revérifie chez SasPay, au plus toutes les 4 s.
    if (order.status === 'pending' && payment?.provider_reference && payment.status === 'pending') {
      const last = payment.last_checked_at ? Date.parse(payment.last_checked_at) : 0;
      if (Date.now() - last > 4000) {
        await this.db.from('payments').update({ last_checked_at: new Date().toISOString() }).eq('id', payment.id);
        try {
          const s = await this.providerStatus(payment);
          if (s.status !== 'PENDING') await this.settle(payment.id, s.status, s.reason);
        } catch (e) {
          this.log.warn(`Vérification ${payment.id} impossible : ${(e as Error).message}`);
        }
      }
    }

    const fresh = await this.orderFor(orderId, token);
    const freshPayment = await this.latestPayment(fresh.id);
    return {
      id: fresh.id,
      number: Number(fresh.number),
      status: fresh.status === 'paid' ? 'paid' : fresh.status === 'pending' ? 'pending' : 'failed',
      failure: fresh.status === 'failed' && freshPayment ? await this.failureOf(freshPayment.id) : null,
      amount: Number(fresh.total_amount),
      currency: fresh.currency,
      paidAt: fresh.paid_at,
    };
  }

  /** Contenu acheté : fichiers, leçons, consignes. Uniquement pour une commande payée. */
  async access(orderId: string, token: string) {
    const order = await this.orderFor(orderId, token);
    if (order.status !== 'paid') throw new NotFoundException('Commande non payée.');

    const { data: items } = await this.db
      .from('order_items')
      .select('product_id, product_name, products ( id, type, name, cover_url, external_url, delivery_instructions )')
      .eq('order_id', order.id);
    const { data: customer } = await this.db.from('customers').select('email, full_name').eq('id', order.customer_id).single();

    const products = await Promise.all(
      (items ?? []).map(async (it) => {
        const p = it.products as unknown as {
          id: string;
          type: 'file' | 'course' | 'service';
          name: string;
          cover_url: string | null;
          external_url: string | null;
          delivery_instructions: string | null;
        };
        const [files, lessons] = await Promise.all([
          p.type === 'file'
            ? this.db.from('product_files').select('id, file_name, size_bytes, mime_type').eq('product_id', p.id).order('position')
            : Promise.resolve({ data: [] }),
          p.type === 'course'
            ? this.db.from('course_lessons').select('id, title, content, video_url, duration_seconds').eq('product_id', p.id).order('position')
            : Promise.resolve({ data: [] }),
        ]);
        return {
          id: p.id,
          type: p.type,
          name: p.name,
          coverUrl: p.cover_url,
          files: (files.data ?? []).map((f) => ({ id: f.id, name: f.file_name, size: Number(f.size_bytes), mime: f.mime_type })),
          lessons: (lessons.data ?? []).map((l) => ({ id: l.id, title: l.title, content: l.content, videoUrl: l.video_url, duration: l.duration_seconds })),
          // Instructions après achat et lien de contact : tous les types de produit.
          instructions: p.delivery_instructions,
          externalUrl: p.external_url,
        };
      }),
    );

    return { number: Number(order.number), email: customer?.email ?? null, name: customer?.full_name ?? null, products };
  }

  /** Lien de téléchargement temporaire d'un fichier acheté. */
  async downloadUrl(orderId: string, token: string, fileId: string, ttl: number, meta: { ip?: string; userAgent?: string }) {
    const order = await this.orderFor(orderId, token);
    if (order.status !== 'paid') throw new NotFoundException('Commande non payée.');
    const { data: file } = await this.db.from('product_files').select('id, product_id, storage_path, file_name').eq('id', fileId).maybeSingle();
    if (!file) throw new NotFoundException('Fichier introuvable.');
    const { data: ent } = await this.db
      .from('entitlements')
      .select('id')
      .eq('order_id', order.id)
      .eq('product_id', file.product_id)
      .is('revoked_at', null)
      .maybeSingle();
    if (!ent) throw new NotFoundException('Accès introuvable.');

    const { data: signed, error } = await this.db.storage
      .from('product-files')
      .createSignedUrl(file.storage_path, ttl, { download: file.file_name });
    if (error || !signed) throw this.fail('Lien de téléchargement impossible', error);

    void this.db.from('download_events').insert({ entitlement_id: ent.id, product_file_id: file.id, ip: meta.ip || null, user_agent: meta.userAgent || null });
    return signed.signedUrl;
  }

  /**
   * Rattrapage : revérifie chez SasPay les paiements restés « en attente » (webhook coupé,
   * acheteur parti avant la fin). Laisse 3 min au parcours normal, ignore au-delà de 7 jours.
   */
  async reconcilePending(): Promise<{ checked: number; settled: number }> {
    if (!this.saspay.configured && !this.moneyFusion.configured) return { checked: 0, settled: 0 };
    const now = Date.now();
    const { data: rows, error } = await this.db
      .from('payments')
      .select('id, provider, provider_reference, created_at')
      .eq('status', 'pending')
      .not('provider_reference', 'is', null)
      .lt('created_at', new Date(now - 3 * 60_000).toISOString())
      .gt('created_at', new Date(now - 7 * 24 * 3_600_000).toISOString())
      .order('created_at', { ascending: true })
      .limit(50);
    if (error) throw new Error(error.message);

    let settled = 0;
    for (const p of rows ?? []) {
      try {
        await this.db.from('payments').update({ last_checked_at: new Date().toISOString() }).eq('id', p.id);
        const s = await this.providerStatus(p as Pick<PaymentRow, 'id' | 'provider' | 'provider_reference' | 'created_at'>);
        if (s.status !== 'PENDING') {
          await this.settle(p.id, s.status, s.reason);
          settled++;
        }
      } catch (e) {
        this.log.warn(`Rattrapage ${p.id} impossible : ${(e as Error).message}`);
      }
    }
    return { checked: rows?.length ?? 0, settled };
  }

  /* ─── 3. Règlement (webhook ou vérification) ──────────────────────────── */

  /**
   * Statut final d'un paiement. Idempotent : peut être appelé plusieurs fois sans effet de bord.
   * `reason` : motif d'échec déjà connu (sinon il est demandé à SasPay).
   */
  async settle(paymentId: string, status: SaspayStatus, reason?: FailureReason): Promise<void> {
    if (status === 'PENDING') return;
    const { data: payment } = await this.db.from('payments').select('*').eq('id', paymentId).maybeSingle();
    if (!payment) return;

    if (status === 'SUCCESS') {
      // Gagnant unique : seule la mise à jour qui fait passer à « succeeded » enregistre la vente.
      const { data: won } = await this.db
        .from('payments')
        .update({ status: 'succeeded', failure_code: null, failure_reason: null })
        .eq('id', paymentId)
        .in('status', ['pending', 'failed'])
        .select('id');
      if (won?.length) {
        await this.recordSale(payment.order_id);
      }
      await this.afterPaid(payment.order_id, paymentId);
      return;
    }

    // Motif déjà connu (ex. paiement Money Fusion expiré).
    if (reason) {
      await this.markFailed(paymentId, reason, null);
      return;
    }

    // Échec ou annulation : on cherche le motif chez SasPay.
    let message: string | null = null;
    let found: FailureReason = status === 'CANCELLED' ? 'cancelled' : 'unknown';
    if (payment.provider_reference && payment.provider === 'saspay') {
      try {
        const detail = await this.saspay.transaction(payment.provider_reference);
        message = detail.errorMessage;
        if (status !== 'CANCELLED') found = classifyFailure(`${detail.errorCode ?? ''} ${detail.errorMessage ?? ''}`);
      } catch {
        // Motif inconnu : on garde « unknown ».
      }
    }
    await this.markFailed(paymentId, found, message);
  }

  private async markFailed(paymentId: string, reason: FailureReason, message: string | null) {
    const { data: changed } = await this.db
      .from('payments')
      .update({ status: 'failed', failure_code: reason, failure_reason: message?.slice(0, 500) ?? FAILURE_REASONS[reason] })
      .eq('id', paymentId)
      .eq('status', 'pending')
      .select('order_id, store_id, amount, currency, network');
    const p = changed?.[0];
    if (!p) return;
    await this.db.from('orders').update({ status: 'failed' }).eq('id', p.order_id).eq('status', 'pending');

    // Meta : échec avec son motif.
    const { data: order } = await this.db.from('orders').select('tracking, country, customer_id').eq('id', p.order_id).single();
    const { data: customer } = await this.db.from('customers').select('email, phone, full_name').eq('id', order?.customer_id).maybeSingle();
    const { data: items } = await this.db.from('order_items').select('product_id, product_name').eq('order_id', p.order_id);
    const tr = (order?.tracking ?? {}) as Record<string, string | undefined>;
    void this.meta.send(p.store_id, {
      name: 'PaymentFailed',
      id: `payfail_${paymentId}`,
      sourceUrl: tr.source_url,
      buyer: { email: customer?.email, phone: customer?.phone, country: order?.country, ip: tr.ip, userAgent: tr.user_agent, fbp: tr.fbp, fbc: tr.fbc },
      custom: {
        value: Number(p.amount) / 10 ** minorUnit(p.currency),
        currency: p.currency,
        content_ids: (items ?? []).map((i) => i.product_id),
        content_name: (items ?? []).map((i) => i.product_name).join(', '),
        content_type: 'product',
        order_id: p.order_id,
        payment_method: p.network,
        failure_reason: reason,
        failure_label: FAILURE_REASONS[reason],
        failure_detail: message ?? undefined,
      },
    });
  }

  private async recordSale(orderId: string) {
    const { error } = await this.db.rpc('record_sale', { p_order_id: orderId });
    if (error) throw this.fail('Enregistrement de la vente impossible', error);
  }

  /** E-mails et Meta, une seule fois par commande (verrou : notified_at). */
  private async afterPaid(orderId: string, paymentId?: string) {
    const lock = paymentId
      ? await this.db.from('payments').update({ notified_at: new Date().toISOString() }).eq('id', paymentId).is('notified_at', null).select('id')
      : { data: [{ id: 'free' }] };
    if (!lock.data?.length) return;

    try {
      const { data: order } = await this.db
        .from('orders')
        .select('id, number, store_id, customer_id, currency, total_amount, access_token, country, tracking')
        .eq('id', orderId)
        .single();
      if (!order) return;
      const [{ data: store }, { data: customer }, { data: items }, { data: payment }] = await Promise.all([
        this.db.from('stores').select('slug, name, owner_id, accent_color, support_email').eq('id', order.store_id).single(),
        this.db.from('customers').select('email, full_name, phone').eq('id', order.customer_id).single(),
        this.db.from('order_items').select('product_id, product_name').eq('order_id', order.id),
        paymentId ? this.db.from('payments').select('network').eq('id', paymentId).single() : Promise.resolve({ data: null }),
      ]);
      if (!store || !customer) return;
      const names = (items ?? []).map((i) => i.product_name).join(', ');
      const total = formatMoney(Number(order.total_amount), order.currency);
      const accessUrl = this.thankYouUrl(store.slug, order);
      const tr = (order.tracking ?? {}) as Record<string, string | undefined>;

      // Acheteur : accès au produit.
      await this.sendBuyerEmail({ order, store, customer, names, total, accessUrl });

      // Vendeur : nouvelle vente.
      const { data: owner } = await this.db.from('profiles').select('email, full_name').eq('id', store.owner_id).maybeSingle();
      if (owner?.email) {
        await this.email.send({
          to: owner.email,
          subject: `Nouvelle vente : ${total} 🎉`,
          html: emailLayout({
            preheader: `${customer.full_name ?? customer.email} vient d'acheter ${names}.`,
            title: `Nouvelle vente : ${total}`,
            intro: `${customer.full_name ?? customer.email} vient d'acheter « ${names} » sur ${store.name}.`,
            rows: [
              ['Commande', `n° ${order.number}`],
              ['Client', customer.email],
              ['Moyen de paiement', payment?.network ?? '—'],
            ],
            cta: { label: 'Voir mes ventes', url: `https://app.${this.rootDomain}/dashboard` },
            footer: 'Le produit a été envoyé automatiquement à votre client.',
          }),
        });
      }

      // Telegram : seules les ventes réussies sont signalées au vendeur.
      const ownerFirstName = owner?.full_name?.trim().split(/\s+/)[0] ?? '';
      void this.telegram.notifyStore(
        order.store_id,
        'sale',
        [
          `🎉 <b>Great ${tg(ownerFirstName)} !</b>`,
          'Tu viens de réaliser une nouvelle vente.',
          '',
          `💰 <b>${tg(total)}</b>`,
          `📦 ${tg(names)}`,
          `👤 ${tg(customer.full_name ?? customer.email)}`,
          `🧾 Commande n° ${order.number}`,
        ].join('\n'),
      );

      // Meta : vente terminée (même event_id que le pixel de la page de remerciement).
      void this.meta.send(order.store_id, {
        name: 'Purchase',
        id: `order_${order.id}`,
        sourceUrl: tr.source_url,
        buyer: { email: customer.email, phone: customer.phone, country: order.country, ip: tr.ip, userAgent: tr.user_agent, fbp: tr.fbp, fbc: tr.fbc },
        custom: {
          value: Number(order.total_amount) / 10 ** minorUnit(order.currency),
          currency: order.currency,
          content_ids: (items ?? []).map((i) => i.product_id),
          content_name: names,
          content_type: 'product',
          num_items: items?.length ?? 1,
          order_id: order.id,
          payment_method: payment?.network ?? undefined,
        },
      });
    } catch (e) {
      this.log.error(`Notifications de la commande ${orderId} : ${(e as Error).message}`);
    }
  }

  /** Renvoie à l'acheteur l'e-mail avec son lien d'accès (bouton « Renvoyer l'accès » du vendeur). */
  async resendBuyerAccess(orderId: string): Promise<boolean> {
    const { data: order } = await this.db
      .from('orders')
      .select('id, number, store_id, customer_id, currency, total_amount, access_token, status')
      .eq('id', orderId)
      .maybeSingle();
    if (!order || order.status !== 'paid') return false;
    const [{ data: store }, { data: customer }, { data: items }] = await Promise.all([
      this.db.from('stores').select('slug, name, accent_color, support_email').eq('id', order.store_id).single(),
      this.db.from('customers').select('email, full_name').eq('id', order.customer_id).single(),
      this.db.from('order_items').select('product_name').eq('order_id', order.id),
    ]);
    if (!store || !customer) return false;
    return this.sendBuyerEmail({
      order,
      store,
      customer,
      names: (items ?? []).map((i) => i.product_name).join(', '),
      total: formatMoney(Number(order.total_amount), order.currency),
      accessUrl: this.thankYouUrl(store.slug, order),
    });
  }

  private sendBuyerEmail(x: {
    order: { number: number };
    store: { name: string; accent_color: string; support_email: string | null };
    customer: { email: string; full_name: string | null };
    names: string;
    total: string;
    accessUrl: string;
  }) {
    const { order, store, customer, names, total, accessUrl } = x;
    return this.email.send({
      to: customer.email,
      fromName: store.name,
      replyTo: store.support_email,
      subject: `Votre achat : ${names}`,
      html: emailLayout({
        preheader: `Merci ! Votre produit vous attend.`,
        title: 'Merci pour votre achat 🎉',
        intro: `Bonjour ${customer.full_name?.split(' ')[0] ?? ''}, votre paiement est confirmé. Votre produit est disponible tout de suite.`,
        rows: [
          ['Produit', names],
          ['Montant', total],
          ['Commande', `n° ${order.number}`],
        ],
        cta: { label: 'Accéder à mon produit', url: accessUrl, color: store.accent_color },
        footer: `Gardez cet e-mail : le bouton ci-dessus vous redonne accès à votre achat à tout moment. Une question ? Répondez à cet e-mail pour écrire à ${store.name}.`,
      }),
    });
  }

  /** Frais prélevés par SasPay (pris sur la commission Boutiko, jamais montrés au vendeur). */
  async recordProviderFee(paymentId: string, fee: string | number | undefined): Promise<void> {
    const value = Number(fee);
    if (!Number.isFinite(value) || value < 0) return;
    const { data: p } = await this.db.from('payments').select('currency').eq('id', paymentId).maybeSingle();
    if (!p) return;
    await this.db
      .from('payments')
      .update({ provider_fee: Math.round(value * 10 ** minorUnit(p.currency)) })
      .eq('id', paymentId);
  }

  /* ─── Outils ──────────────────────────────────────────────────────────── */

  async paymentByReference(reference: string, provider: 'saspay' | 'moneyfusion' = 'saspay'): Promise<PaymentRow | null> {
    const { data } = await this.db.from('payments').select('*').eq('provider', provider).eq('provider_reference', reference).maybeSingle();
    return (data as PaymentRow | null) ?? null;
  }

  private async upsertCustomer(storeId: string, email: string, name: string, phone: string | null, country: string): Promise<string> {
    const { data: existing } = await this.db.from('customers').select('id').eq('store_id', storeId).ilike('email', email).maybeSingle();
    if (existing) {
      await this.db.from('customers').update({ full_name: name, phone, country }).eq('id', existing.id);
      return existing.id as string;
    }
    const { data, error } = await this.db
      .from('customers')
      .insert({ store_id: storeId, email, full_name: name, phone, country })
      .select('id')
      .single();
    if (error?.code === '23505') return this.upsertCustomer(storeId, email, name, phone, country);
    if (error || !data) throw this.fail('Enregistrement du client impossible', error);
    return data.id as string;
  }

  private async orderFor(orderId: string, token: string): Promise<OrderRow> {
    if (!/^[0-9a-f-]{36}$/i.test(orderId) || !/^[0-9a-f]{64}$/.test(token)) throw new NotFoundException('Commande introuvable.');
    const { data } = await this.db
      .from('orders')
      .select('id, number, store_id, customer_id, status, currency, total_amount, access_token, country, tracking, paid_at, created_at')
      .eq('id', orderId)
      .eq('access_token', token)
      .maybeSingle();
    if (!data) throw new NotFoundException('Commande introuvable.');
    return data as OrderRow;
  }

  private async orderStatus(orderId: string): Promise<CheckoutStart['status']> {
    const { data } = await this.db.from('orders').select('status').eq('id', orderId).single();
    return data?.status === 'paid' ? 'paid' : data?.status === 'pending' ? 'pending' : 'failed';
  }

  private async latestPayment(orderId: string): Promise<PaymentRow | null> {
    const { data } = await this.db.from('payments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    return (data as PaymentRow | null) ?? null;
  }

  private async failureOf(paymentId: string) {
    const { data } = await this.db.from('payments').select('failure_code').eq('id', paymentId).single();
    return describe((data?.failure_code as FailureReason) ?? 'unknown');
  }

  private fail(context: string, error: unknown) {
    this.log.error(`${context} : ${JSON.stringify(error)}`);
    return new ServiceUnavailableException('Une erreur est survenue. Réessayez dans un instant.');
  }
}

function describe(code: FailureReason) {
  const c = code in FAILURE_REASONS ? code : 'unknown';
  return { code: c, label: FAILURE_REASONS[c], advice: FAILURE_ADVICE[c] };
}

/** Refus avant même le paiement (erreur 4xx de SasPay). */
function refusalReason(e: SaspayError): FailureReason {
  switch (e.code) {
    case 'invalid_customer':
      return 'invalid_number';
    case 'prepayment_otp_missing':
      return 'declined';
    case 'no_route_available':
    case 'invalid_method':
    case 'missing_method':
    case 'no_exchange_rate':
    case 'unreachable':
      return 'technical';
    default:
      return classifyFailure(e.message);
  }
}
