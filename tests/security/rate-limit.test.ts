import { describe, expect, it } from 'vitest';
import { createLoginLimiter } from '@/lib/auth/rate-limit';

describe('login limiter', () => {
  it('blocks after 5 failures and re-allows after the 15-minute window', () => {
    let t = 1_000_000;
    const limiter = createLoginLimiter({ now: () => t });
    for (let i = 0; i < 5; i++) {
      expect(limiter.check('ip').allowed).toBe(true);
      limiter.fail('ip');
    }
    const blocked = limiter.check('ip');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(blocked.retryAfterSec).toBeLessThanOrEqual(900);

    t += 10 * 60 * 1000;
    expect(limiter.check('ip')).toEqual({ allowed: false, retryAfterSec: 300 });

    t += 5 * 60 * 1000;
    expect(limiter.check('ip').allowed).toBe(true);
  });

  it('keys are independent and reset clears a key', () => {
    const limiter = createLoginLimiter({ now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.fail('a');
    expect(limiter.check('a').allowed).toBe(false);
    expect(limiter.check('b').allowed).toBe(true);
    limiter.reset('a');
    expect(limiter.check('a').allowed).toBe(true);
  });

  it('caps the number of tracked keys at 1000, evicting the oldest', () => {
    const limiter = createLoginLimiter({ now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.fail('key-0');
    for (let i = 1; i <= 1000; i++) limiter.fail(`key-${i}`);
    expect(limiter.size()).toBeLessThanOrEqual(1000);
    // key-0 was the oldest entry, so it was evicted and is no longer blocked.
    expect(limiter.check('key-0').allowed).toBe(true);
  });
});
