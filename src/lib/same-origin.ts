import type { NextRequest } from 'next/server';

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
