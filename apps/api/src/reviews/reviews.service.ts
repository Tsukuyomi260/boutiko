import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { EmailService, emailLayout } from '../notifications/email.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

const HOUR_MS = 3_600_000;
/** Un achat se note à partir de 24 h : le temps d'ouvrir le produit et de s'en servir. */
export const REVIEW_DELAY_MS = 24 * HOUR_MS;
/** Invitation automatique : achats récents seulement. Un ancien client n'est sollicité que par son vendeur. */
export const AUTO_INVITE_WINDOW_MS = 4 * 24 * HOUR_MS;
/** Sur 24 h, toutes boutiques confondues : les e-mails servent d'abord aux achats et aux codes de connexion. */
export const INVITES_PER_DAY = 40;
export const COMMENT_MAX = 1000;

/** Envois simultanés : assez pour ne pas faire attendre le vendeur, sous la limite de Resend (10 par seconde). */
const SEND_TOGETHER = 3;
/** Au-delà, l'e-mail deviendrait une liste : les autres achats se notent depuis la même page. */
const PRODUCTS_PER_EMAIL = 5;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReviewInput = { productId?: unknown; rating?: unknown; comment?: unknown };
type RequestRow = { order_id: string; store_id: string; customer_id: string; product_id: string; product_name: string; paid_at: string };
type OrderLink = {
  id: string;
  access_token: string;
  stores: { slug: string; name: string; accent_color: string; support_email: string | null };
  customers: { email: string; full_name: string | null };
};

/** Avis des acheteurs. Un avis tient à un achat payé : c'est le lien d'achat qui prouve qui écrit. */
@Injectable()
export class ReviewsService {
  private readonly log = new Logger('Avis');

  constructor(
    private readonly supabase: SupabaseService,
    private readonly payments: PaymentsService,
    private readonly email: EmailService,
  ) {}

  private get db() {
    return this.supabase.admin;
  }

  /** Ce que l'acheteur peut noter depuis sa page d'achat, et ce qu'il a déjà écrit. */
  async forOrder(orderId: string, token: string) {
    const order = await this.payments.orderFor(orderId, token);
    const opensAt = reviewOpensAt(order);
    if (!opensAt) return null;

    const [{ data: items }, { data: customer }] = await Promise.all([
      this.db.from('order_items').select('product_id').eq('order_id', order.id),
      this.db.from('customers').select('full_name').eq('id', order.customer_id).maybeSingle(),
    ]);
    const ids = (items ?? []).map((i) => i.product_id as string);
    const { data: reviews, error } = await this.db
      .from('product_reviews')
      .select('product_id, rating, comment, comment_hidden, reply, created_at')
      .eq('customer_id', order.customer_id)
      .in('product_id', ids);
    if (error) throw this.fail('Lecture des avis impossible', error);

    return {
      open: Date.now() >= opensAt.getTime(),
      opensAt: opensAt.toISOString(),
      country: order.country,
      author: publicName(customer?.full_name),
      items: ids.map((productId) => {
        const r = reviews?.find((x) => x.product_id === productId);
        return {
          productId,
          review: r ? { rating: r.rating as number, comment: r.comment as string | null, hidden: r.comment_hidden as boolean, reply: r.reply as string | null, at: r.created_at as string } : null,
        };
      }),
    };
  }

  /** Publie l'avis, ou remplace celui que cet acheteur avait déjà laissé sur ce produit. */
  async save(orderId: string, token: string, input: ReviewInput) {
    const rating = input.rating;
    if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Choisissez une note de 1 à 5 étoiles.');
    }
    const comment = cleanComment(input.comment);
    if (comment && comment.length > COMMENT_MAX) throw new BadRequestException('Votre avis est trop long : 1 000 caractères au maximum.');

    const order = await this.payments.orderFor(orderId, token);
    const opensAt = reviewOpensAt(order);
    if (!opensAt) throw new UnprocessableEntityException('Seul un achat payé peut être noté.');
    if (Date.now() < opensAt.getTime()) throw new UnprocessableEntityException('Vous pourrez donner votre avis 24 h après votre achat.');

    const productId = typeof input.productId === 'string' && UUID_RE.test(input.productId) ? input.productId : null;
    if (!productId) throw new NotFoundException('Produit introuvable.');
    const [{ data: item }, { data: customer }, { data: store }] = await Promise.all([
      this.db.from('order_items').select('product_id').eq('order_id', order.id).eq('product_id', productId).maybeSingle(),
      this.db.from('customers').select('full_name').eq('id', order.customer_id).maybeSingle(),
      this.db.from('stores').select('slug').eq('id', order.store_id).maybeSingle(),
    ]);
    if (!item || !store) throw new NotFoundException('Produit introuvable.');

    // Un commentaire masqué par le vendeur le reste après modification : c'est à lui de le réafficher.
    const { error } = await this.db.from('product_reviews').upsert(
      {
        store_id: order.store_id,
        product_id: productId,
        customer_id: order.customer_id,
        order_id: order.id,
        rating,
        comment,
        author_name: publicName(customer?.full_name),
      },
      { onConflict: 'product_id,customer_id' },
    );
    if (error) throw this.fail("Enregistrement de l'avis impossible", error);
    return { storeSlug: store.slug as string };
  }

  /** Bouton « Demander un avis » du vendeur : tous ses clients qui n'ont encore rien dit, anciens compris. */
  inviteStore(storeId: string) {
    return this.invite({ p_store: storeId });
  }

  /** Passage automatique : les achats de plus de 24 h, sans remonter aux anciens clients. */
  inviteRecent(now = Date.now()) {
    return this.invite({ p_since: new Date(now - AUTO_INVITE_WINDOW_MS).toISOString() });
  }

  /**
   * Un seul e-mail par client, avec un bouton par produit acheté. `left` : clients qui restent à contacter,
   * parce que la limite du jour est atteinte (`limited`) ou que l'envoi a échoué.
   */
  private async invite(filter: { p_store?: string; p_since?: string }): Promise<{ sent: number; failed: number; left: number; limited: boolean }> {
    const { data, error } = await this.db.rpc('review_requests', filter);
    if (error) throw this.fail('Lecture des avis à demander impossible', error);
    const byCustomer = new Map<string, RequestRow[]>();
    for (const r of (data ?? []) as RequestRow[]) byCustomer.set(r.customer_id, [...(byCustomer.get(r.customer_id) ?? []), r]);
    const customers = [...byCustomer.values()];
    if (!customers.length) return { sent: 0, failed: 0, left: 0, limited: false };

    const { count, error: countError } = await this.db
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .gte('review_asked_at', new Date(Date.now() - 24 * HOUR_MS).toISOString());
    if (countError) throw this.fail('Lecture des demandes du jour impossible', countError);
    const today = customers.slice(0, Math.max(0, INVITES_PER_DAY - (count ?? 0)));

    let [sent, failed, taken] = [0, 0, 0];
    for (let i = 0; i < today.length; i += SEND_TOGETHER) {
      const results = await Promise.all(today.slice(i, i + SEND_TOGETHER).map((rows) => this.inviteCustomer(rows)));
      const failures = results.filter((r) => r === 'failed').length;
      failed += failures;
      taken += results.filter((r) => r === 'taken').length;
      sent += results.filter((r) => r === 'sent').length;
      // Tout un groupe refusé : clé, quota ou panne. Inutile d'insister, le prochain passage reprendra.
      if (failures === results.length) break;
    }
    return { sent, failed, left: customers.length - sent - taken, limited: today.length < customers.length };
  }

  /** La commande est réservée avant l'envoi (jamais deux e-mails), et rendue si l'envoi échoue. */
  private async inviteCustomer(rows: RequestRow[]): Promise<'sent' | 'failed' | 'taken'> {
    const { data: claimed } = await this.db
      .from('orders')
      .update({ review_asked_at: new Date().toISOString() })
      .in('id', [...new Set(rows.map((r) => r.order_id))])
      .is('review_asked_at', null)
      .select('id, access_token, stores ( slug, name, accent_color, support_email ), customers ( email, full_name )');
    const orders = new Map(((claimed ?? []) as unknown as OrderLink[]).map((o) => [o.id, o]));
    const [first] = orders.values();
    if (!first) return 'taken';

    // Le même produit acheté deux fois n'est demandé qu'une fois, depuis l'achat le plus récent.
    const seen = new Set<string>();
    const products = rows.flatMap((r) => {
      const order = orders.get(r.order_id);
      if (!order || seen.has(r.product_id)) return [];
      seen.add(r.product_id);
      return [{ name: r.product_name, url: `${this.payments.thankYouUrl(order.stores.slug, order)}#avis` }];
    });
    const ok = await this.email.send({
      to: first.customers.email,
      fromName: first.stores.name,
      replyTo: first.stores.support_email,
      ...invitation(first.stores, first.customers, products.slice(0, PRODUCTS_PER_EMAIL)),
    });
    if (ok) return 'sent';
    await this.db.from('orders').update({ review_asked_at: null }).in('id', [...orders.keys()]);
    return 'failed';
  }

  private fail(context: string, error: unknown) {
    this.log.error(`${context} : ${JSON.stringify(error)}`);
    return new ServiceUnavailableException('Une erreur est survenue. Réessayez dans un instant.');
  }
}

/** Date à partir de laquelle un achat se note. null : commande non payée, remboursée ou à 0 F. */
export function reviewOpensAt(order: { status: string; paid_at: string | null; total_amount: number }): Date | null {
  if (order.status !== 'paid' || !order.paid_at || Number(order.total_amount) <= 0) return null;
  return new Date(Date.parse(order.paid_at) + REVIEW_DELAY_MS);
}

/** Nom affiché sous l'avis : « Awa K. ». Un e-mail ou un numéro tapé à la place du nom n'est jamais montré. */
export function publicName(fullName: unknown): string {
  const words = (typeof fullName === 'string' ? fullName : '')
    .normalize('NFC')
    .split(/[\s,]+/)
    .filter((w) => !/[@\d]/.test(w))
    .flatMap((w) => w.split('.'))
    .filter((w) => /^\p{L}[\p{L}\p{M}'’-]*$/u.test(w));
  if (!words.length) return 'Client';
  const start = (word: string, length: number) => Array.from(word).slice(0, length).join('');
  const first = start(words[0], 30)
    .toLocaleLowerCase('fr')
    .replace(/(^|[-'’])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase('fr'));
  return words.length > 1 ? `${first} ${start(words.at(-1)!, 1).toLocaleUpperCase('fr')}.` : first;
}

/** Texte brut : sans caractères invisibles ni longues suites de lignes vides. Vide = pas de commentaire. */
function cleanComment(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{C}\n\u200d]/gu, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text || null;
}

function invitation(store: OrderLink['stores'], customer: OrderLink['customers'], products: { name: string; url: string }[]) {
  const quote = (name: string) => `«\u00a0${name}\u00a0»`;
  const firstName = customer.full_name?.trim().split(/\s+/)[0];
  const single = products.length === 1;
  return {
    subject: single ? `Votre avis sur ${quote(products[0].name)}` : `Votre avis sur vos achats chez ${store.name}`,
    html: emailLayout({
      preheader: "Une note et quelques mots, en moins d'une minute.",
      title: "Qu'en avez-vous pensé\u00a0?",
      intro:
        `${firstName ? `Bonjour ${firstName}` : 'Bonjour'}, ` +
        `${single ? `vous avez acheté ${quote(products[0].name)}` : 'vous avez fait plusieurs achats'} sur ${store.name}. ` +
        "Votre avis aide les prochains acheteurs à choisir, et le vendeur à s'améliorer.",
      cta: products.map((p) => ({ label: single ? 'Donner mon avis' : `Noter ${quote(p.name)}`, url: p.url, color: store.accent_color })),
      footer:
        "Cet e-mail n'est envoyé qu'une seule fois." +
        (store.support_email ? ` Une question\u00a0? Répondez-y pour écrire à ${store.name}.` : ''),
    }),
  };
}
