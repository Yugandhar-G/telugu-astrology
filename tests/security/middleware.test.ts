import { afterEach, describe, expect, it, vi } from 'vitest';
import { middleware } from '@/middleware';
import { configuredEnv, getRequest, sessionCookie, setEnv } from './helpers';

afterEach(() => {
  vi.unstubAllEnvs();
});

function isPassThrough(res: Response): boolean {
  return res.headers.get('x-middleware-next') === '1';
}

describe('middleware', () => {
  it('redirects an anonymous dashboard request to /login with next', async () => {
    configuredEnv();
    const res = await middleware(getRequest('/dashboard/saved'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fdashboard%2Fsaved');
  });

  it('redirects dashboard pages to /login when auth is not configured', async () => {
    setEnv({});
    const res = await middleware(getRequest('/dashboard/panchang', { cookie: await sessionCookie() }));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });

  it('returns 401 JSON for /api/drive without a session and 503 without a secret', async () => {
    configuredEnv();
    const anon = await middleware(getRequest('/api/drive/charts'));
    expect(anon.status).toBe(401);
    expect(await anon.json()).toEqual({ success: false, error: 'Unauthorized' });

    setEnv({});
    const unconfigured = await middleware(getRequest('/api/drive/charts'));
    expect(unconfigured.status).toBe(503);
    expect(await unconfigured.json()).toEqual({ success: false, error: 'Authentication is not configured' });
  });

  it('passes through dashboard and drive requests with a valid cookie', async () => {
    configuredEnv();
    const cookie = await sessionCookie();
    expect(isPassThrough(await middleware(getRequest('/dashboard/panchang', { cookie })))).toBe(true);
    expect(isPassThrough(await middleware(getRequest('/api/drive/charts', { cookie })))).toBe(true);
  });

  it('redirects / by session state', async () => {
    configuredEnv();
    const withCookie = await middleware(getRequest('/', { cookie: await sessionCookie() }));
    expect(withCookie.status).toBe(307);
    expect(withCookie.headers.get('location')).toBe('http://localhost:3000/dashboard/panchang');
    const anon = await middleware(getRequest('/'));
    expect(anon.headers.get('location')).toBe('http://localhost:3000/login');
  });

  it('sends a logged-in user away from /login, and lets anonymous users see it', async () => {
    configuredEnv();
    const authed = await middleware(getRequest('/login', { cookie: await sessionCookie() }));
    expect(authed.headers.get('location')).toBe('http://localhost:3000/dashboard/panchang');
    expect(isPassThrough(await middleware(getRequest('/login')))).toBe(true);
  });

  it('does not treat /dashboardx as a dashboard page', async () => {
    configuredEnv();
    expect(isPassThrough(await middleware(getRequest('/dashboardx')))).toBe(true);
  });
});
