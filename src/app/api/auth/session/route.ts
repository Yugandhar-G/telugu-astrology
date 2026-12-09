import type { NextRequest } from 'next/server';
import { getAuthConfig } from '@/lib/auth/config';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/session';
import { jsonOk } from '@/lib/validation/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const cfg = getAuthConfig();
  const authenticated = cfg.ok && (await verifySession(req.cookies.get(SESSION_COOKIE)?.value, cfg.secret)) !== null;
  return jsonOk({ configured: cfg.ok, authenticated });
}
