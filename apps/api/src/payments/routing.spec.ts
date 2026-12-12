import {
  CircuitBreaker,
  MONEYFUSION_EXPIRE_MS,
  moneyFusionOutcome,
  providerOrder,
  type PaymentPrimary,
} from './routing.js';

const base = {
  network: 'orange_gn',
  currency: 'XOF',
  primary: 'auto' as PaymentPrimary,
  moneyFusionUsable: true,
  saspayConfigured: true,
};

describe('providerOrder', () => {
  it('auto: SasPay first where its payments already went through', () => {
    for (const network of ['orange_cm', 'airtel_cd', 'vodacom_cd', 'wave_ci', 'mtn_bj', 'orange_sn', 'airtel_ga', 'moov_bf']) {
      expect(providerOrder({ ...base, network })).toEqual(['saspay', 'moneyfusion']);
    }
  });

  it('auto: Money Fusion first everywhere else', () => {
    for (const network of ['orange_gn', 'mtn_gn', 'orange_ml', 'wave_sn', 'orange_ci', 'orange_bf', 'moov_tg', 'moov_bj']) {
      expect(providerOrder({ ...base, network })).toEqual(['moneyfusion', 'saspay']);
    }
  });

  it('PAYMENT_PRIMARY forces one provider first for every network (kill switch)', () => {
    expect(providerOrder({ ...base, primary: 'saspay', network: 'orange_gn' })).toEqual(['saspay', 'moneyfusion']);
    expect(providerOrder({ ...base, primary: 'moneyfusion', network: 'orange_cm' })).toEqual(['moneyfusion', 'saspay']);
  });

  it('skips Money Fusion when it is down (circuit open) or not configured', () => {
    expect(providerOrder({ ...base, moneyFusionUsable: false })).toEqual(['saspay']);
  });

  it('keeps SasPay alone for networks Money Fusion does not offer', () => {
    expect(providerOrder({ ...base, network: 'wizall_sn' })).toEqual(['saspay']);
    expect(providerOrder({ ...base, network: 'airtel_cg' })).toEqual(['saspay']);
    expect(providerOrder({ ...base, network: 'card' })).toEqual(['saspay']);
  });

  it('keeps SasPay alone outside F CFA (Money Fusion only takes XOF/XAF)', () => {
    expect(providerOrder({ ...base, currency: 'GNF' })).toEqual(['saspay']);
    expect(providerOrder({ ...base, currency: 'XAF' })).toEqual(['moneyfusion', 'saspay']);
  });

  it('works with Money Fusion alone when SasPay is not configured', () => {
    expect(providerOrder({ ...base, saspayConfigured: false })).toEqual(['moneyfusion']);
    expect(providerOrder({ ...base, saspayConfigured: false, moneyFusionUsable: false })).toEqual([]);
  });
});

describe('moneyFusionOutcome', () => {
  const created = '2026-12-11T10:00:00.000Z';
  const t0 = Date.parse(created);

  it('settles paid and failed payments', () => {
    expect(moneyFusionOutcome('SUCCESS', created, t0)).toEqual({ status: 'SUCCESS' });
    expect(moneyFusionOutcome('FAILED', created, t0)).toEqual({ status: 'FAILED', reason: 'unknown' });
  });

  it('waits while the buyer may still pay', () => {
    expect(moneyFusionOutcome('PENDING', created, t0 + 5 * 60_000)).toEqual({ status: 'PENDING' });
    expect(moneyFusionOutcome('NOT_PAID', created, t0 + 5 * 60_000)).toEqual({ status: 'PENDING' });
  });

  it('expires an abandoned payment (Money Fusion keeps it « pending » forever)', () => {
    const late = t0 + MONEYFUSION_EXPIRE_MS + 1;
    expect(moneyFusionOutcome('PENDING', created, late)).toEqual({ status: 'FAILED', reason: 'timeout' });
    expect(moneyFusionOutcome('NOT_PAID', created, late)).toEqual({ status: 'FAILED', reason: 'timeout' });
  });
});

describe('CircuitBreaker', () => {
  it('opens after 3 consecutive failures, once', () => {
    const b = new CircuitBreaker(3, 60_000);
    expect(b.recordFailure(0)).toBeNull();
    expect(b.recordFailure(0)).toBeNull();
    expect(b.isOpen(0)).toBe(false);
    expect(b.recordFailure(0)).toBe('opened');
    expect(b.isOpen(1_000)).toBe(true);
    expect(b.recordFailure(1_000)).toBeNull();
  });

  it('lets one payment retry after the cooldown, and reports recovery', () => {
    const b = new CircuitBreaker(3, 60_000);
    for (let i = 0; i < 3; i++) b.recordFailure(0);
    expect(b.isOpen(59_999)).toBe(true);
    expect(b.isOpen(60_001)).toBe(false);
    expect(b.recordSuccess()).toBe('recovered');
    expect(b.recordSuccess()).toBeNull();
  });

  it('a success resets the failure count', () => {
    const b = new CircuitBreaker(3, 60_000);
    b.recordFailure(0);
    b.recordFailure(0);
    b.recordSuccess();
    expect(b.recordFailure(0)).toBeNull();
    expect(b.isOpen(0)).toBe(false);
  });
});
