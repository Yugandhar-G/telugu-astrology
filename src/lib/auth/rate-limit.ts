// In-memory login throttle (fixed window per key).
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

  return {
    check(key) {
      const t = now();
      const entry = live(key, t);
      if (!entry || entry.failures < max) return { allowed: true, retryAfterSec: 0 };
      const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + windowMs - t) / 1000));
      return { allowed: false, retryAfterSec };
    },
    fail(key) {
      const t = now();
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
    },
    reset(key) {
      entries.delete(key);
    },
    size() {
      return entries.size;
    },
  };
}
