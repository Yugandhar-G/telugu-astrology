import { describe, expect, it } from 'vitest';
import { createLoginLimiter } from '@/lib/auth/rate-limit';

describe('login limiter', () => {
  it('blocks after 5 attempts and re-allows after the 15-minute window', () => {
    let t = 1_000_000;
    const limiter = createLoginLimiter({ now: () => t });
    for (let i = 0; i < 5; i++) expect(limiter.attempt('ip').allowed).toBe(true);
    const blocked = limiter.attempt('ip');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(blocked.retryAfterSec).toBeLessThanOrEqual(900);

    // Refused attempts are not counted, so the fixed window is not extended.
    t += 10 * 60 * 1000;
    expect(limiter.attempt('ip')).toEqual({ allowed: false, retryAfterSec: 300 });

    t += 5 * 60 * 1000;
    expect(limiter.attempt('ip').allowed).toBe(true);
  });

  it('keys are independent and reset clears a key', () => {
    const limiter = createLoginLimiter({ now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.attempt('a');
    expect(limiter.attempt('a').allowed).toBe(false);
    expect(limiter.attempt('b').allowed).toBe(true);
    limiter.reset('a');
    expect(limiter.attempt('a').allowed).toBe(true);
  });

  it('caps the number of tracked keys at 1000, evicting the oldest', () => {
    const limiter = createLoginLimiter({ now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.attempt('key-0');
    for (let i = 1; i <= 1000; i++) limiter.attempt(`key-${i}`);
    expect(limiter.size()).toBeLessThanOrEqual(1000);
    // key-0 was the oldest entry, so it was evicted and is no longer blocked.
    expect(limiter.attempt('key-0').allowed).toBe(true);
  });

  it('attempt() checks and counts in one step: the 6th call in a window is refused', () => {
    let t = 0;
    const limiter = createLoginLimiter({ now: () => t });
    const gates = Array.from({ length: 7 }, () => limiter.attempt('ip'));
    expect(gates.map((g) => g.allowed)).toEqual([true, true, true, true, true, false, false]);
    expect(gates[5].retryAfterSec).toBe(900);
    t += 15 * 60 * 1000;
    expect(limiter.attempt('ip').allowed).toBe(true);
    limiter.reset('ip');
    expect(limiter.size()).toBe(0);
  });

  it('exposes no separate check()/fail() pair', () => {
    const limiter = createLoginLimiter() as unknown as Record<string, unknown>;
    expect(Object.keys(limiter).sort()).toEqual(['attempt', 'reset', 'size']);
  });
});
