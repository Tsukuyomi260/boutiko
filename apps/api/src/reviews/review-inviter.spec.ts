import { INVITE_EVERY_MS, ReviewInviter } from './review-inviter.js';
import type { ReviewsService } from './reviews.service.js';

const inviterWith = (inviteRecent: () => Promise<unknown>) => new ReviewInviter({ inviteRecent } as unknown as ReviewsService);

describe('ReviewInviter', () => {
  it('runs every 30 minutes', () => {
    expect(INVITE_EVERY_MS).toBe(1_800_000);
  });

  it('never runs two passes at once, and survives an error', async () => {
    let fail!: () => void;
    const invite = vi
      .fn<() => Promise<unknown>>()
      .mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error('Resend indisponible')))))
      .mockResolvedValue({ sent: 1, failed: 0 });
    const inviter = inviterWith(invite);
    const first = inviter.run();
    await inviter.run();
    expect(invite).toHaveBeenCalledTimes(1);
    fail();
    await expect(first).resolves.toBeUndefined();
    await inviter.run();
    expect(invite).toHaveBeenCalledTimes(2);
  });

  it('does not start timers under tests', () => {
    const spy = vi.spyOn(globalThis, 'setInterval');
    inviterWith(vi.fn()).onApplicationBootstrap();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
