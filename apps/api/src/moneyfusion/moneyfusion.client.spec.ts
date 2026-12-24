import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { mapMoneyFusionEvent, mapMoneyFusionStatus, MoneyFusionClient, MoneyFusionError } from './moneyfusion.client.js';

const undiciFetch = vi.hoisted(() => vi.fn());
vi.mock('undici', () => ({
  fetch: undiciFetch,
  ProxyAgent: class {
    constructor(readonly url: string) {}
  },
}));

const API_URL = 'https://pay.moneyfusion.net/boutiko/test/pay/';

function client(apiUrl = API_URL, proxyUrl = '') {
  const values: Record<string, string> = { MONEYFUSION_API_URL: apiUrl, MONEYFUSION_PROXY_URL: proxyUrl };
  return new MoneyFusionClient({ get: (key: string) => values[key] ?? '' } as unknown as ConfigService<Env, true>);
}

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

const payment = {
  amount: 5000,
  label: 'Formation Excel',
  phone: '664216439',
  name: 'Falikou Kande',
  orderId: 'order-1',
  paymentId: 'pay-1',
  returnUrl: 'https://hermes-store.boutiko.site/merci/order-1?t=abc',
  webhookUrl: 'https://boutiko.onrender.com/webhooks/moneyfusion',
};

afterEach(() => vi.unstubAllGlobals());

describe('mapMoneyFusionStatus', () => {
  it.each([
    ['paid', 'SUCCESS'],
    ['failure', 'FAILED'],
    ['no paid', 'NOT_PAID'],
    ['pending', 'PENDING'],
    [undefined, 'PENDING'],
  ])('%s → %s', (raw, expected) => {
    expect(mapMoneyFusionStatus(raw)).toBe(expected);
  });
});

describe('mapMoneyFusionEvent', () => {
  it('only final events settle a payment', () => {
    expect(mapMoneyFusionEvent('payin.session.completed')).toBe('SUCCESS');
    expect(mapMoneyFusionEvent('payin.session.cancelled')).toBe('FAILED');
    expect(mapMoneyFusionEvent('payin.session.pending')).toBeNull();
    expect(mapMoneyFusionEvent('anything')).toBeNull();
  });
});

describe('MoneyFusionClient', () => {
  it('is off without an API link', () => {
    expect(client('').configured).toBe(false);
    expect(client().configured).toBe(true);
  });

  it('creates a payment with the documented body and returns the payment page', async () => {
    const fetch = mockFetch(200, { statut: true, token: 'tok123', message: 'paiement en cours', url: 'https://payin.moneyfusion.net/payment/tok123/boutiko' });
    const res = await client().createPayment(payment);
    expect(res).toEqual({ token: 'tok123', url: 'https://payin.moneyfusion.net/payment/tok123/boutiko' });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(API_URL);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      totalPrice: 5000,
      article: [{ 'Formation Excel': 5000 }],
      personal_Info: [{ orderId: 'order-1', paymentId: 'pay-1' }],
      numeroSend: '664216439',
      nomclient: 'Falikou Kande',
      return_url: payment.returnUrl,
      webhook_url: payment.webhookUrl,
    });
  });

  it('creates the payment through the fixed-IP proxy when one is set, status stays direct', async () => {
    const direct = mockFetch(200, { statut: true, data: { statut: 'pending' } });
    undiciFetch.mockResolvedValue(new Response(JSON.stringify({ statut: true, token: 'tok9', url: 'https://payin.moneyfusion.net/payment/tok9/x' })));
    const c = client(API_URL, 'http://user:pass@proxy.example.com:80');
    await c.createPayment(payment);
    expect(undiciFetch).toHaveBeenCalledTimes(1);
    expect(undiciFetch.mock.calls[0][1].dispatcher.url).toBe('http://user:pass@proxy.example.com:80');
    expect(direct).not.toHaveBeenCalled();
    await c.detail('tok9');
    expect(direct).toHaveBeenCalledTimes(1);
  });

  it('turns a refusal (unauthorised IP…) into an error', async () => {
    mockFetch(200, { statut: false, message: 'IP non autorisée ou application non approuvée (1.2.3.4)' });
    await expect(client().createPayment(payment)).rejects.toThrow(/IP non autorisée/);
  });

  it('turns an HTTP error or a non-JSON page into an error', async () => {
    mockFetch(500, '<html>Erreur</html>');
    await expect(client().createPayment(payment)).rejects.toBeInstanceOf(MoneyFusionError);
  });

  it('reads the status, the fee and the method', async () => {
    const fetch = mockFetch(200, { statut: true, data: { tokenPay: 'tok123', statut: 'paid', frais: 150, moyen: 'orange', Montant: 5000 } });
    expect(await client().detail('tok123')).toEqual({ status: 'SUCCESS', fee: 150, method: 'orange' });
    expect(fetch.mock.calls[0][0]).toBe('https://pay.moneyfusion.net/paiementNotif/tok123');
  });

  it('rejects a malformed token without calling Money Fusion', async () => {
    const fetch = mockFetch(200, {});
    await expect(client().detail('../../etc')).rejects.toBeInstanceOf(MoneyFusionError);
    expect(fetch).not.toHaveBeenCalled();
  });
});
