// Node-only credential check (node:crypto). Never import from middleware or
// client code; only /api/auth/login, tests and scripts use it.

import { createHmac, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { normalizeEmail, type ValidAuthConfig } from './config';
import { bytesToBase64Url } from './encoding';

/**
 * Defaults for new hashes. scripts/dev/hash-password.mjs duplicates these
 * numbers (it is plain JS run by node, so it cannot import this file); a test
 * checks that its output verifies here.
 */
export const DEFAULT_SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, saltBytes: 16, keyBytes: 32 } as const;

function scryptAsync(password: string, salt: Uint8Array, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

function scryptOptions(N: number, r: number, p: number): ScryptOptions {
  // Node's default maxmem (32 MiB) is too small for some valid parameter sets.
  return { N, r, p, maxmem: 256 * N * r + 1024 * 1024 };
}

/** Constant-time string equality via HMAC digests of equal length. */
function hmacEqual(secret: string, a: string, b: string): boolean {
  const da = createHmac('sha256', secret).update(a, 'utf8').digest();
  const db = createHmac('sha256', secret).update(b, 'utf8').digest();
  return timingSafeEqual(da, db);
}

export async function hashPassword(
  password: string,
  params: { N?: number; r?: number; p?: number; salt?: Uint8Array; keyBytes?: number } = {}
): Promise<string> {
  const N = params.N ?? DEFAULT_SCRYPT_PARAMS.N;
  const r = params.r ?? DEFAULT_SCRYPT_PARAMS.r;
  const p = params.p ?? DEFAULT_SCRYPT_PARAMS.p;
  const salt = params.salt ?? randomBytes(DEFAULT_SCRYPT_PARAMS.saltBytes);
  const key = await scryptAsync(password, salt, params.keyBytes ?? DEFAULT_SCRYPT_PARAMS.keyBytes, scryptOptions(N, r, p));
  return `scrypt:${N}:${r}:${p}:${bytesToBase64Url(salt)}:${bytesToBase64Url(key)}`;
}

/**
 * Checks email and password. Both checks always run (no short-circuit), so the
 * response time does not reveal whether the email matched.
 */
export async function verifyCredentials(cfg: ValidAuthConfig, email: string, password: string): Promise<boolean> {
  const emailOk = hmacEqual(cfg.secret, normalizeEmail(email), cfg.email);
  let passwordOk: boolean;
  const pw = cfg.password;
  if (pw.kind === 'hash') {
    const derived = await scryptAsync(password, pw.salt, pw.key.length, scryptOptions(pw.N, pw.r, pw.p));
    passwordOk = timingSafeEqual(derived, pw.key);
  } else {
    passwordOk = hmacEqual(cfg.secret, password, pw.value);
  }
  return emailOk && passwordOk;
}
