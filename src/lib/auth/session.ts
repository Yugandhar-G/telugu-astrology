// Stateless signed session token. Edge-safe: Web Crypto only, so the same code
// runs in middleware and in Node route handlers.
//
// Format: v1.<b64url(JSON{v:1,sub:'owner',iat,exp})>.<b64url(HMAC-SHA256(secret, "v1.<payload>"))>
// Revocation: rotate AUTH_SECRET. Logout only clears the cookie; a copied token
// stays valid until `exp` (documented residual risk).

import { base64UrlToBytes, bytesToBase64Url, utf8Decode, utf8Encode } from './encoding';

export const SESSION_COOKIE = 'ta_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 604800
/** Tolerated clock skew for `iat` in the future. */
const MAX_FUTURE_IAT_SECONDS = 60;
const TOKEN_VERSION = 'v1';

export interface SessionClaims {
  sub: string;
  iat: number;
  exp: number;
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    utf8Encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSession(
  secret: string,
  opts: { now?: number; ttlSeconds?: number } = {}
): Promise<string> {
  const iat = opts.now ?? nowSeconds();
  const exp = iat + (opts.ttlSeconds ?? SESSION_TTL_SECONDS);
  const payload = bytesToBase64Url(utf8Encode(JSON.stringify({ v: 1, sub: 'owner', iat, exp })));
  const signingInput = `${TOKEN_VERSION}.${payload}`;
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, utf8Encode(signingInput)));
  return `${signingInput}.${bytesToBase64Url(sig)}`;
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

/** Returns the claims of a valid, unexpired token, else null. Never throws. */
export async function verifySession(
  token: string | undefined,
  secret: string,
  now: number = nowSeconds()
): Promise<SessionClaims | null> {
  try {
    if (!token || !secret) return null;
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) return null;
    const payloadBytes = base64UrlToBytes(parts[1]);
    const sig = base64UrlToBytes(parts[2]);
    if (!payloadBytes || !sig || sig.length === 0) return null;

    const key = await hmacKey(secret);
    // subtle.verify compares in constant time.
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sig,
      utf8Encode(`${parts[0]}.${parts[1]}`)
    );
    if (!valid) return null;

    const claims: unknown = JSON.parse(utf8Decode(payloadBytes));
    if (typeof claims !== 'object' || claims === null) return null;
    const { v, sub, iat, exp } = claims as Record<string, unknown>;
    if (v !== 1 || typeof sub !== 'string' || !isInt(iat) || !isInt(exp)) return null;
    if (exp <= now) return null;
    if (iat > now + MAX_FUTURE_IAT_SECONDS) return null;
    if (exp - iat > SESSION_TTL_SECONDS) return null;
    return { sub, iat, exp };
  } catch {
    return null;
  }
}

/**
 * Set-Cookie value for the session cookie (login sets it, logout clears it with
 * maxAge 0). Serialised here rather than via NextResponse.cookies so the
 * attributes are exact: HttpOnly; SameSite=Lax; Path=/; Max-Age; Secure in production.
 */
export function serializeSessionCookie(value: string, maxAge: number, env: { NODE_ENV?: string } = process.env): string {
  const parts = [`${SESSION_COOKIE}=${value}`, 'Path=/', `Max-Age=${maxAge}`, 'HttpOnly', 'SameSite=Lax'];
  if (env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}
