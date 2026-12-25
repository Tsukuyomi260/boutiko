import type { EmailService } from '../notifications/email.service.js';
import type { PaymentsService } from '../payments/payments.service.js';
import type { SupabaseService } from '../supabase/supabase.service.js';
import { INVITES_PER_DAY, publicName, reviewOpensAt, ReviewsService } from './reviews.service.js';

type Row = Record<string, unknown>;
const HOUR = 3_600_000;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const PRODUCT = id(1);

/** Juste assez de supabase-js pour ces tests : filtres, mise à jour, upsert et fonctions. */
function fakeDb(tables: Record<string, Row[]>, rpc: Record<string, (args: Row) => Row[]> = {}) {
  const from = (table: string) => {
    const tests: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    let counting = false;
    const keep = (test: (r: Row) => boolean) => (tests.push(test), query);
    // Filtres et mise à jour d'un seul coup, comme le fait Postgres.
    const run = () => {
      const rows = (tables[table] ??= []).filter((r) => tests.every((t) => t(r)));
      if (patch) rows.forEach((r) => Object.assign(r, patch));
      return { data: counting ? null : rows.map((r) => ({ ...r })), count: counting ? rows.length : null, error: null };
    };
    const query = {
      select: (_: string, o?: { head?: boolean }) => ((counting = !!o?.head), query),
      eq: (k: string, v: unknown) => keep((r) => r[k] === v),
      in: (k: string, v: unknown[]) => keep((r) => v.includes(r[k])),
      is: (k: string, v: unknown) => keep((r) => (r[k] ?? null) === v),
      gte: (k: string, v: string) => keep((r) => r[k] != null && (r[k] as string) >= v),
      update: (v: Row) => ((patch = v), query),
      upsert: (v: Row) => {
        const old = tables[table].find((r) => r.product_id === v.product_id && r.customer_id === v.customer_id);
        if (old) Object.assign(old, v);
        else tables[table].push({ comment_hidden: false, reply: null, created_at: ago(0), ...v });
        return Promise.resolve({ error: null });
      },
      maybeSingle: () => Promise.resolve({ data: run().data?.[0] ?? null, error: null }),
      // oxlint-disable-next-line unicorn/no-thenable -- comme les requêtes de supabase-js
      then: (done: (r: ReturnType<typeof run>) => unknown) => Promise.resolve(run()).then(done),
    };
    return query;
  };
  return { from, rpc: (name: string, args: Row) => Promise.resolve({ data: rpc[name](args), error: null }) };
}

function setup(order: Row = {}, tables: Record<string, Row[]> = {}, requests: Row[] = []) {
  const full = { id: id(10), store_id: id(20), customer_id: id(30), status: 'paid', total_amount: 1199, country: 'BJ', paid_at: ago(25), ...order };
  const data: Record<string, Row[]> = {
    order_items: [{ order_id: full.id, product_id: PRODUCT }],
    customers: [{ id: full.customer_id, full_name: 'KOFFI awa marie' }],
    stores: [{ id: full.store_id, slug: 'studio-awa' }],
    product_reviews: [],
    orders: [],
    ...tables,
  };
  const send = vi.fn<EmailService['send']>().mockResolvedValue(true);
  const rpc = vi.fn(() => requests);
  const service = new ReviewsService(
    { admin: fakeDb(data, { review_requests: rpc }) } as unknown as SupabaseService,
    { orderFor: () => Promise.resolve(full), thankYouUrl: (slug: string, o: { id: string }) => `https://${slug}.test/merci/${o.id}?t=x` } as unknown as PaymentsService,
    { send } as unknown as EmailService,
  );
  const save = (input: Row) => service.save(full.id, 'x', { productId: PRODUCT, rating: 5, ...input });
  return { service, data, send, rpc, save };
}

describe('reviewOpensAt', () => {
  it('opens 24 hours after the payment, however old the purchase is', () => {
    expect(reviewOpensAt({ status: 'paid', paid_at: '2026-12-06T10:00:00Z', total_amount: 500 })).toEqual(new Date('2026-12-07T10:00:00Z'));
  });

  it('never opens for an unpaid, refunded or free order', () => {
    expect(reviewOpensAt({ status: 'pending', paid_at: null, total_amount: 500 })).toBeNull();
    expect(reviewOpensAt({ status: 'refunded', paid_at: ago(48), total_amount: 500 })).toBeNull();
    expect(reviewOpensAt({ status: 'paid', paid_at: ago(48), total_amount: 0 })).toBeNull();
  });
});

describe('publicName', () => {
  it.each([
    ['Awa Koffi', 'Awa K.'],
    ['  JEAN-PAUL   de souza ', 'Jean-Paul S.'],
    ["n'guessan éric", "N'Guessan É."],
    ['Fatou', 'Fatou'],
    ['awa@exemple.test', 'Client'],
    ['Awa 90000000', 'Awa'],
    ['', 'Client'],
    [null, 'Client'],
  ])('%s → %s', (name, shown) => expect(publicName(name)).toBe(shown));
});

describe('ReviewsService: buyer', () => {
  it('publishes the review under a short name', async () => {
    const { save, data } = setup();
    await expect(save({ rating: 4, comment: '  Très clair.\r\n\r\n\r\n\r\nMerci\u202e !\t ' })).resolves.toEqual({ storeSlug: 'studio-awa' });
    expect(data.product_reviews).toEqual([
      expect.objectContaining({ product_id: PRODUCT, customer_id: id(30), rating: 4, comment: 'Très clair.\n\nMerci !', author_name: 'Koffi M.' }),
    ]);
  });

  it('replaces the first review instead of adding one, and leaves a hidden comment hidden', async () => {
    const { save, data } = setup();
    await save({ comment: 'Un' });
    data.product_reviews[0].comment_hidden = true;
    await save({ rating: 2, comment: ' ' });
    expect(data.product_reviews).toHaveLength(1);
    expect(data.product_reviews[0]).toMatchObject({ rating: 2, comment: null, comment_hidden: true });
  });

  it('refuses before 24 hours, and a free order', async () => {
    const early = setup({ paid_at: ago(23) });
    await expect(early.save({})).rejects.toThrow('24 h après');
    await expect(setup({ total_amount: 0 }).save({})).rejects.toThrow('Seul un achat payé');
    expect(early.data.product_reviews).toEqual([]);
  });

  it('refuses a product that is not in the order', async () => {
    await expect(setup().save({ productId: id(2) })).rejects.toThrow('Produit introuvable');
    await expect(setup().save({ productId: 'abc' })).rejects.toThrow('Produit introuvable');
  });

  it.each([0, 6, 4.5, '5', null, undefined])('refuses the rating %s', async (rating) => {
    await expect(setup().save({ rating })).rejects.toThrow('1 à 5');
  });

  it('refuses a comment over 1000 characters', async () => {
    await expect(setup().save({ comment: 'a'.repeat(1001) })).rejects.toThrow('trop long');
  });

  it('tells the page when the review opens and what was already written', async () => {
    const { service, save } = setup();
    expect(await service.forOrder(id(10), 'x')).toMatchObject({ open: true, country: 'BJ', author: 'Koffi M.', items: [{ productId: PRODUCT, review: null }] });
    await save({ rating: 3, comment: 'Correct' });
    expect((await service.forOrder(id(10), 'x'))?.items[0].review).toMatchObject({ rating: 3, comment: 'Correct', hidden: false, reply: null });
    expect(await setup({ paid_at: ago(1) }).service.forOrder(id(10), 'x')).toMatchObject({ open: false });
    expect(await setup({ total_amount: 0 }).service.forOrder(id(10), 'x')).toBeNull();
  });
});

describe('ReviewsService: invitations', () => {
  const store = { slug: 'studio-awa', name: 'Studio Awa', accent_color: '#0D6A6A', support_email: null };
  /** n clients avec un achat chacun. */
  const buyers = (n: number) => {
    const orders: Row[] = Array.from({ length: n }, (_, i) => ({
      id: id(100 + i),
      access_token: 'x',
      review_asked_at: null,
      stores: store,
      customers: { email: `client${i}@test.dev`, full_name: `Client${i} Test` },
    }));
    const requests: Row[] = orders.map((o, i) => ({ order_id: o.id, store_id: id(20), customer_id: id(200 + i), product_id: PRODUCT, product_name: 'Guide' }));
    return { orders, requests };
  };
  const asked = (orders: Row[]) => orders.filter((o) => o.review_asked_at).length;

  it('sends one e-mail per customer, with one button per product', async () => {
    const { orders, requests } = buyers(2);
    // Le premier client a aussi acheté un autre produit, et deux fois le même.
    orders.push({ ...orders[0], id: id(150) }, { ...orders[0], id: id(151) });
    requests.push(
      { ...requests[0], order_id: id(150), product_id: id(2), product_name: 'Cours <1>' },
      { ...requests[0], order_id: id(151) },
    );
    const { service, send } = setup({}, { orders }, requests);
    await expect(service.inviteStore(id(20))).resolves.toEqual({ sent: 2, failed: 0, left: 0, limited: false });
    expect(asked(orders)).toBe(4);
    const [first, second] = send.mock.calls.map(([mail]) => mail);
    expect(first).toMatchObject({ to: 'client0@test.dev', fromName: 'Studio Awa', subject: 'Votre avis sur vos achats chez Studio Awa' });
    expect(first.html.match(/<a href=/g)).toHaveLength(2);
    expect(first.html).toContain('Cours &lt;1&gt;');
    expect(second.subject).toBe('Votre avis sur «\u00a0Guide\u00a0»');
    expect(second.html).toContain(`https://studio-awa.test/merci/${id(101)}?t=x#avis`);
  });

  it('never asks the same customer twice', async () => {
    const { orders, requests } = buyers(1);
    const { service, send } = setup({}, { orders }, requests);
    await Promise.all([service.inviteStore(id(20)), service.inviteRecent()]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('gives the order back when the e-mail fails, and stops when nothing goes out', async () => {
    const { orders, requests } = buyers(9);
    const { service, send } = setup({}, { orders }, requests);
    send.mockResolvedValue(false);
    await expect(service.inviteStore(id(20))).resolves.toEqual({ sent: 0, failed: 3, left: 9, limited: false });
    expect(send).toHaveBeenCalledTimes(3);
    expect(asked(orders)).toBe(0);
  });

  it('skips one bad address and goes on', async () => {
    const { orders, requests } = buyers(5);
    const { service, send } = setup({}, { orders }, requests);
    send.mockImplementation((mail) => Promise.resolve(mail.to !== 'client1@test.dev'));
    await expect(service.inviteStore(id(20))).resolves.toEqual({ sent: 4, failed: 1, left: 1, limited: false });
  });

  it('stays under the daily limit', async () => {
    const { orders, requests } = buyers(INVITES_PER_DAY + 5);
    orders.push({ id: id(900), review_asked_at: ago(2) }, { id: id(901), review_asked_at: ago(30) });
    const { service, send } = setup({}, { orders }, requests);
    await expect(service.inviteStore(id(20))).resolves.toEqual({ sent: INVITES_PER_DAY - 1, failed: 0, left: 6, limited: true });
    expect(send).toHaveBeenCalledTimes(INVITES_PER_DAY - 1);
  });

  it('only goes back 4 days on its own', async () => {
    const { service, rpc } = setup();
    await service.inviteRecent(Date.parse('2026-12-25T12:00:00Z'));
    expect(rpc).toHaveBeenCalledWith({ p_since: '2026-12-21T12:00:00.000Z' });
  });
});
