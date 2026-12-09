// In-memory login throttle (fixed window per key).
// The route calls attempt() BEFORE the (async, slow) password check. attempt()
// is synchronous, so check-and-increment is atomic within the process and a
// parallel burst cannot slip past the limit while earlier requests are still
// inside scrypt. A successful login calls reset(); a failed one needs no
// further call because its attempt is already counted.
// Limits, stated honestly: state is per serverless instance, resets on cold
// start, is not shared across instances, and can be bypassed by rotating IPs.
// The scrypt cost and a strong password are the real defence.

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_KEYS = 1000;

interface Entry {
  failures: number;
  windowStart: number;
}

export interface LoginLimiter {
  /** Atomically checks the limit and, if allowed, counts one attempt. */
  attempt(key: string): { allowed: boolean; retryAfterSec: number };
  check(key: string): { allowed: boolean; retryAfterSec: number };
  fail(key: string): void;
  reset(key: string): void;
  size(): number;
}

export function createLoginLimiter(
  opts: { max?: number; windowMs?: number; maxKeys?: number; now?: () => number } = {}
): LoginLimiter {
  const max = opts.max ?? LOGIN_MAX_FAILURES;
  const windowMs = opts.windowMs ?? LOGIN_WINDOW_MS;
  const maxKeys = opts.maxKeys ?? LOGIN_MAX_KEYS;
  const now = opts.now ?? Date.now;
  // Map keeps insertion order, so the first key is the oldest entry.
  const entries = new Map<string, Entry>();

  function live(key: string, t: number): Entry | undefined {
    const entry = entries.get(key);
    if (entry && t - entry.windowStart >= windowMs) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }

  function check(key: string, t: number): { allowed: boolean; retryAfterSec: number } {
    const entry = live(key, t);
    if (!entry || entry.failures < max) return { allowed: true, retryAfterSec: 0 };
    const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + windowMs - t) / 1000));
    return { allowed: false, retryAfterSec };
  }

  function count(key: string, t: number): void {
    const entry = live(key, t);
    if (entry) {
      entry.failures += 1;
      return;
    }
    entries.set(key, { failures: 1, windowStart: t });
    while (entries.size > maxKeys) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
  }

  return {
    attempt(key) {
      const t = now();
      const gate = check(key, t);
      if (gate.allowed) count(key, t);
      return gate;
    },
    check(key) {
      return check(key, now());
    },
    fail(key) {
      count(key, now());
    },
    reset(key) {
      entries.delete(key);
    },
    size() {
      return entries.size;
    },
  };
}
