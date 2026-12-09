import type { NextRequest } from 'next/server';
import { isSameOrigin } from '@/lib/auth/guard';
import { serializeSessionCookie } from '@/lib/auth/session';
import { jsonError, jsonOk } from '@/lib/validation/http';

export const dynamic = 'force-dynamic';

/** Clears the session cookie. A copied token stays valid until it expires (rotate AUTH_SECRET to revoke). */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, 'Forbidden');
  const res = jsonOk();
  res.headers.append('Set-Cookie', serializeSessionCookie('', 0));
  return res;
}
