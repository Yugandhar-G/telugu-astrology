// Page and API gate. Edge runtime: imports only the edge-safe auth modules
// (config.ts, session.ts). Route handlers check the session again (guard.ts).

import { NextResponse, type NextRequest } from 'next/server';
import { getSessionSecret } from '@/lib/auth/config';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/session';

/**
 * API prefixes that need a session. The calculators (/api/panchang, /api/kundali,
 * /api/matchmaking, /api/timezone) are public by design (spec D1); to make one
 * private, add it here AND to `config.matcher` below.
 */
const PROTECTED_API_PREFIXES = ['/api/drive'] as const;
const PROTECTED_PAGE_PREFIX = '/dashboard';
const HOME_PATH = '/dashboard/panchang';
const LOGIN_PATH = '/login';

function startsWithSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function apiError(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function redirectTo(req: NextRequest, pathname: string, next?: string): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  if (next) url.searchParams.set('next', next);
  return NextResponse.redirect(url, 307);
}

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const { pathname } = req.nextUrl;
  const secret = getSessionSecret();
  const authenticated = secret !== null && (await verifySession(req.cookies.get(SESSION_COOKIE)?.value, secret)) !== null;

  if (PROTECTED_API_PREFIXES.some((prefix) => startsWithSegment(pathname, prefix))) {
    if (!secret) return apiError(503, 'Authentication is not configured');
    if (!authenticated) return apiError(401, 'Unauthorized');
    return NextResponse.next();
  }

  if (startsWithSegment(pathname, PROTECTED_PAGE_PREFIX)) {
    return authenticated ? NextResponse.next() : redirectTo(req, LOGIN_PATH, pathname);
  }

  if (pathname === '/') return redirectTo(req, authenticated ? HOME_PATH : LOGIN_PATH);
  if (pathname === LOGIN_PATH && authenticated) return redirectTo(req, HOME_PATH);
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/dashboard/:path*', '/api/drive/:path*'],
};
