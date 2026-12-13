// Auth configuration from environment variables. Edge-safe: no `node:` imports,
// and nothing is read at module load, so `next build` works without env vars.

import { base64UrlToBytes } from './encoding';

export const MIN_SECRET_LENGTH = 32;

/** Upper bounds keep a malformed hash from requesting absurd scrypt memory/CPU. */
const MAX_SCRYPT_N = 2 ** 20;
const MAX_SCRYPT_R = 32;
const MAX_SCRYPT_P = 16;
const MIN_SALT_BYTES = 8;
const MIN_KEY_BYTES = 16;

type Env = Record<string, string | undefined>;

export type PasswordConfig =
  | { kind: 'hash'; N: number; r: number; p: number; salt: Uint8Array; key: Uint8Array }
  | { kind: 'plain'; value: string };

export type AuthConfigFailure =
  | 'missing-secret'
  | 'short-secret'
  | 'missing-email'
  | 'missing-password'
  | 'bad-hash';

export type AuthConfig =
  | { ok: true; secret: string; email: string; password: PasswordConfig }
  | { ok: false; reason: AuthConfigFailure };

export type ValidAuthConfig = Extract<AuthConfig, { ok: true }>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Returns the session signing secret, or null when it is missing or shorter than 32 chars. */
export function getSessionSecret(env: Env = process.env): string | null {
  const secret = env.AUTH_SECRET;
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

function parsePositiveInt(value: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) return null;
  return Number(value);
}

/** Parses `scrypt:<N>:<r>:<p>:<saltB64url>:<keyB64url>`; null when malformed. */
export function parsePasswordHash(hash: string): Extract<PasswordConfig, { kind: 'hash' }> | null {
  const parts = hash.trim().split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return null;
  const N = parsePositiveInt(parts[1]);
  const r = parsePositiveInt(parts[2]);
  const p = parsePositiveInt(parts[3]);
  if (N === null || r === null || p === null) return null;
  // N must be a power of two greater than 1 (scrypt requirement).
  if (N < 2 || N > MAX_SCRYPT_N || (N & (N - 1)) !== 0) return null;
  if (r > MAX_SCRYPT_R || p > MAX_SCRYPT_P) return null;
  const salt = base64UrlToBytes(parts[4]);
  const key = base64UrlToBytes(parts[5]);
  if (!salt || !key || salt.length < MIN_SALT_BYTES || key.length < MIN_KEY_BYTES) return null;
  return { kind: 'hash', N, r, p, salt, key };
}

export function getAuthConfig(env: Env = process.env): AuthConfig {
  const rawSecret = env.AUTH_SECRET;
  if (!rawSecret) return { ok: false, reason: 'missing-secret' };
  const secret = getSessionSecret(env);
  if (!secret) return { ok: false, reason: 'short-secret' };

  const email = normalizeEmail(env.AUTH_EMAIL ?? '');
  if (!email) return { ok: false, reason: 'missing-email' };

  // The hash wins when both are set.
  const hash = env.AUTH_PASSWORD_HASH;
  if (hash && hash.trim()) {
    const parsed = parsePasswordHash(hash);
    if (!parsed) return { ok: false, reason: 'bad-hash' };
    return { ok: true, secret, email, password: parsed };
  }
  const plain = env.AUTH_PASSWORD;
  if (plain) return { ok: true, secret, email, password: { kind: 'plain', value: plain } };
  return { ok: false, reason: 'missing-password' };
}
