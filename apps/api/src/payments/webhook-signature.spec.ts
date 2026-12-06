import { createHmac } from 'node:crypto';
import { isValidSaspaySignature } from './webhook-signature.js';

const secret = 'whsec_test';
const body = Buffer.from('{"event":"transaction.success","data":{"id":"abc"}}');
const now = 1_800_000_000_000;
const ts = String(now / 1000);
const sign = (t: string, b: Buffer) => createHmac('sha256', secret).update(`${t}.${b.toString()}`).digest('hex');

describe('isValidSaspaySignature', () => {
  it('accepts a correct signature', () => {
    expect(isValidSaspaySignature(body, sign(ts, body), ts, secret, now)).toBe(true);
  });

  it('rejects a modified body', () => {
    const other = Buffer.from(body.toString().replace('abc', 'abd'));
    expect(isValidSaspaySignature(other, sign(ts, body), ts, secret, now)).toBe(false);
  });

  it('rejects an old timestamp (replay)', () => {
    const old = String(now / 1000 - 301);
    expect(isValidSaspaySignature(body, sign(old, body), old, secret, now)).toBe(false);
  });

  it('rejects missing headers or secret', () => {
    expect(isValidSaspaySignature(body, undefined, ts, secret, now)).toBe(false);
    expect(isValidSaspaySignature(body, sign(ts, body), ts, '', now)).toBe(false);
  });
});
