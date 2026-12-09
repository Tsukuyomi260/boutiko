import { PaymentReconciler, RECONCILE_EVERY_MS } from './payment-reconciler.js';
import type { PaymentsService } from './payments.service.js';

function reconcilerWith(reconcilePending: () => Promise<{ checked: number; settled: number }>) {
  return new PaymentReconciler({ reconcilePending } as unknown as PaymentsService);
}

describe('PaymentReconciler', () => {
  it('runs every 10 minutes', () => {
    expect(RECONCILE_EVERY_MS).toBe(600_000);
  });

  it('checks pending payments', async () => {
    const reconcile = vi.fn().mockResolvedValue({ checked: 2, settled: 1 });
    await reconcilerWith(reconcile).run();
    expect(reconcile).toHaveBeenCalledTimes(1);
  });

  it('never runs two passes at once', async () => {
    let release!: () => void;
    const reconcile = vi
      .fn<() => Promise<{ checked: number; settled: number }>>()
      .mockImplementationOnce(() => new Promise((r) => (release = () => r({ checked: 0, settled: 0 }))))
      .mockResolvedValue({ checked: 0, settled: 0 });
    const rec = reconcilerWith(reconcile);
    const first = rec.run();
    await rec.run();
    expect(reconcile).toHaveBeenCalledTimes(1);
    release();
    await first;
    await rec.run();
    expect(reconcile).toHaveBeenCalledTimes(2);
  });

  it('survives an error and keeps working', async () => {
    const reconcile = vi.fn().mockRejectedValueOnce(new Error('SasPay indisponible')).mockResolvedValue({ checked: 0, settled: 0 });
    const rec = reconcilerWith(reconcile);
    await expect(rec.run()).resolves.toBeUndefined();
    await rec.run();
    expect(reconcile).toHaveBeenCalledTimes(2);
  });

  it('does not start timers under tests', () => {
    const spy = vi.spyOn(globalThis, 'setInterval');
    reconcilerWith(vi.fn()).onApplicationBootstrap();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
