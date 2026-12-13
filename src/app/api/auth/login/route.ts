import type { NextRequest } from 'next/server';
import { getAuthConfig } from '@/lib/auth/config';
import { clientIpKey, isSameOrigin } from '@/lib/auth/guard';
import { loginLimiter } from '@/lib/auth/login-limiter';
import { verifyCredentials } from '@/lib/auth/password';
import { serializeSessionCookie, signSession, SESSION_TTL_SECONDS } from '@/lib/auth/session';
import { jsonError, jsonOk, parseJsonBody } from '@/lib/validation/http';
import { loginSchema } from '@/lib/validation/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, 'Forbidden');

  const body = await parseJsonBody(req, loginSchema);
  if (!body.ok) return body.response;

  const cfg = getAuthConfig();
  if (!cfg.ok) {
    console.error('[auth/login] not configured:', cfg.reason);
    return jsonError(503, 'Authentication is not configured');
  }

  const key = clientIpKey(req);
  // Count the attempt before the slow password check so concurrent requests
  // cannot all pass the gate; a success below clears the counter.
  const gate = loginLimiter.attempt(key);
  if (!gate.allowed) {
    const res = jsonError(429, 'Too many attempts. Try again later.');
    res.headers.set('Retry-After', String(gate.retryAfterSec));
    return res;
  }

  let valid: boolean;
  try {
    valid = await verifyCredentials(cfg, body.data.email, body.data.password);
  } catch (err) {
    console.error('[auth/login]', err);
    return jsonError(500, 'Login failed');
  }
  if (!valid) {
    return jsonError(401, 'Invalid email or password');
  }

  loginLimiter.reset(key);
  const token = await signSession(cfg.secret);
  const res = jsonOk();
  res.headers.append('Set-Cookie', serializeSessionCookie(token, SESSION_TTL_SECONDS));
  return res;
}
