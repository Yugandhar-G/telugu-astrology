import { afterEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as session } from '@/app/api/auth/session/route';
import { hashPassword } from '@/lib/auth/password';
import { configuredEnv, EMAIL, freshIp, getRequest, jsonRequest, PASSWORD, sessionCookie, setEnv } from './helpers';

afterEach(() => {
  vi.unstubAllEnvs();
});

function loginRequest(body: unknown, headers: Record<string, string> = {}) {
  return jsonRequest('/api/auth/login', body, { headers: { 'x-forwarded-for': freshIp(), ...headers } });
}

describe('POST /api/auth/login', () => {
  it('returns 503 when auth env vars are missing', async () => {
    setEnv({});
    const res = await login(loginRequest({ email: EMAIL, password: PASSWORD }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ success: false, error: 'Authentication is not configured' });
  });

  it('sets the session cookie on valid credentials (dev: no Secure)', async () => {
    configuredEnv({ NODE_ENV: 'development' });
    const res = await login(loginRequest({ email: EMAIL, password: PASSWORD }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('ta_session=v1.');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=604800');
    expect(cookie).not.toContain('Secure');
  });

  it('adds Secure in production and accepts a scrypt hash', async () => {
    configuredEnv({ NODE_ENV: 'production', AUTH_PASSWORD_HASH: await hashPassword(PASSWORD, { N: 1024 }) });
    const res = await login(loginRequest({ email: ' Owner@Example.com ', password: PASSWORD }));
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('Secure');
  });

  it('returns 401 with the generic text for bad credentials, and 429 on the 6th attempt', async () => {
    configuredEnv();
    const ip = freshIp();
    const statuses: number[] = [];
    let lastBody: unknown;
    let lastRes: Response | undefined;
    for (let i = 0; i < 6; i++) {
      lastRes = await login(loginRequest({ email: EMAIL, password: 'wrong' }, { 'x-forwarded-for': ip }));
      statuses.push(lastRes.status);
      lastBody = await lastRes.json();
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    const retryAfter = Number(lastRes!.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(900);
    expect(lastBody).toEqual({ success: false, error: 'Too many attempts. Try again later.' });

    const first = await login(loginRequest({ email: 'nobody@example.com', password: PASSWORD }));
    expect(await first.json()).toEqual({ success: false, error: 'Invalid email or password' });
  });

  it('counts concurrent wrong-password attempts before the slow hash check (at most 5 non-429 per window)', async () => {
    // Regression for review round 1 MAJOR-1: check() then an awaited scrypt then fail()
    // let a parallel burst through (observed 30 x 401, 0 x 429 against the built app).
    configuredEnv({ AUTH_PASSWORD: '', AUTH_PASSWORD_HASH: await hashPassword(PASSWORD, { N: 1024 }) });
    const ip = freshIp();
    const results = await Promise.all(
      Array.from({ length: 12 }, () => login(loginRequest({ email: EMAIL, password: 'wrong' }, { 'x-forwarded-for': ip })))
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s !== 429).length).toBeLessThanOrEqual(5);
    expect(statuses.filter((s) => s === 401).length).toBe(5);
    expect(statuses.filter((s) => s === 429).length).toBe(7);
    // The window is spent, so even the correct password is refused until it ends.
    const after = await login(loginRequest({ email: EMAIL, password: PASSWORD }, { 'x-forwarded-for': ip }));
    expect(after.status).toBe(429);
  });

  it('a successful login clears the attempts counted for that IP', async () => {
    configuredEnv();
    const ip = freshIp();
    for (let i = 0; i < 4; i++) {
      expect((await login(loginRequest({ email: EMAIL, password: 'wrong' }, { 'x-forwarded-for': ip }))).status).toBe(401);
    }
    expect((await login(loginRequest({ email: EMAIL, password: PASSWORD }, { 'x-forwarded-for': ip }))).status).toBe(200);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await login(loginRequest({ email: EMAIL, password: 'wrong' }, { 'x-forwarded-for': ip }))).status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('rejects a cross-origin request with 403', async () => {
    configuredEnv();
    const res = await login(loginRequest({ email: EMAIL, password: PASSWORD }, { origin: 'https://evil.example' }));
    expect(res.status).toBe(403);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('accepts a same-origin Origin header', async () => {
    configuredEnv();
    const res = await login(loginRequest({ email: EMAIL, password: PASSWORD }, { origin: 'http://localhost:3000' }));
    expect(res.status).toBe(200);
  });

  it('returns 400 for invalid JSON and for a missing password', async () => {
    configuredEnv();
    const bad = await login(loginRequest('{not json'));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ success: false, error: 'Invalid JSON body' });
    const missing = await login(loginRequest({ email: EMAIL }));
    expect(missing.status).toBe(400);
    expect((await missing.json()).error).toMatch(/^Invalid password: /);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie with the same attributes', async () => {
    const res = await logout(jsonRequest('/api/auth/logout', {}));
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^ta_session=;/);
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('rejects a cross-origin logout', async () => {
    const res = await logout(jsonRequest('/api/auth/logout', {}, { headers: { origin: 'https://evil.example' } }));
    expect(res.status).toBe(403);
  });
});

describe('GET /api/auth/session', () => {
  it('reports not configured', async () => {
    setEnv({});
    const res = await session(getRequest('/api/auth/session'));
    expect(await res.json()).toEqual({ success: true, data: { configured: false, authenticated: false } });
  });

  it('reports configured but anonymous, then authenticated with a valid cookie', async () => {
    configuredEnv();
    const anon = await session(getRequest('/api/auth/session'));
    expect(await anon.json()).toEqual({ success: true, data: { configured: true, authenticated: false } });
    const authed = await session(getRequest('/api/auth/session', { cookie: await sessionCookie() }));
    expect(await authed.json()).toEqual({ success: true, data: { configured: true, authenticated: true } });
  });

  it('treats a cookie signed with another secret as anonymous', async () => {
    configuredEnv();
    const res = await session(getRequest('/api/auth/session', { cookie: await sessionCookie('y'.repeat(32)) }));
    expect((await res.json()).data.authenticated).toBe(false);
  });
});
