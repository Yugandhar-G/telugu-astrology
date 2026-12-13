// Route-handler guards for protected APIs (defense in depth behind middleware).

import type { NextRequest, NextResponse } from 'next/server';
import { jsonError } from '@/lib/validation/http';
import { getSessionSecret } from './config';
import { SESSION_COOKIE, verifySession } from './session';

/** null when the request carries a valid session; otherwise the 503/401 response to return. */
export async function requireSession(req: NextRequest): Promise<NextResponse | null> {
  const secret = getSessionSecret();
  if (!secret) return jsonError(503, 'Authentication is not configured');
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value, secret);
  if (!session) return jsonError(401, 'Unauthorized');
  return null;
}

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(',')[0]?.trim();
  return first ? first : null;
}

/**
 * CSRF check for state-changing routes: when an Origin header is present, its
 * host must equal the request host (x-forwarded-host, else host).
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (origin === null) return true;
  const host = firstHeaderValue(req.headers.get('x-forwarded-host')) ?? firstHeaderValue(req.headers.get('host'));
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    // Includes the opaque origin "null".
    return false;
  }
}

/** Rate-limit key: first x-forwarded-for entry, then x-real-ip. */
export function clientIpKey(req: NextRequest): string {
  return (
    firstHeaderValue(req.headers.get('x-forwarded-for')) ??
    firstHeaderValue(req.headers.get('x-real-ip')) ??
    'unknown'
  );
}
