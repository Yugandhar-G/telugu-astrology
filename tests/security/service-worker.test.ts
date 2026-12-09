import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

// Runs public/serviceWorker.js against fake `self`, `caches` and `fetch`.
const SOURCE = readFileSync(fileURLToPath(new URL('../../public/serviceWorker.js', import.meta.url)), 'utf8');
const ORIGIN = 'https://app.example';

type Handler = (event: unknown) => void;

function load(fetchResponse: Partial<Response>) {
  const handlers: Record<string, Handler> = {};
  const put = vi.fn();
  const addAll = vi.fn(async () => {});
  const cache = { put, addAll };
  const caches = {
    open: vi.fn(async () => cache),
    match: vi.fn(async () => undefined),
    keys: vi.fn(async () => []),
    delete: vi.fn(),
  };
  const response = { ok: true, redirected: false, type: 'basic', clone: () => ({ cloned: true }), ...fetchResponse };
  const fetchMock = vi.fn(async () => response);
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (name: string, fn: Handler) => (handlers[name] = fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  new Function('self', 'caches', 'fetch', SOURCE)(self, caches, fetchMock);

  async function dispatch(path: string, init: { method?: string; mode?: string; headers?: Record<string, string> } = {}) {
    const request = {
      url: `${path.startsWith('http') ? '' : ORIGIN}${path}`,
      method: init.method ?? 'GET',
      mode: init.mode ?? 'cors',
      headers: { get: (name: string) => init.headers?.[name] ?? null },
    };
    let responded: Promise<unknown> | undefined;
    handlers.fetch({ request, respondWith: (p: Promise<unknown>) => (responded = p) });
    if (responded) await responded;
    await new Promise((r) => setTimeout(r, 0));
    return { intercepted: responded !== undefined };
  }

  async function install() {
    let waited: Promise<unknown> | undefined;
    handlers.install({ waitUntil: (p: Promise<unknown>) => (waited = p) });
    await waited;
  }

  return { dispatch, install, put, addAll, source: SOURCE };
}

describe('service worker cache policy', () => {
  it('uses cache v5 and precaches only /login and /manifest.json', async () => {
    const sw = load({});
    await sw.install();
    expect(sw.source).toContain("const CACHE_NAME = 'telugu-astrology-v5'");
    expect(sw.addAll).toHaveBeenCalledWith(['/login', '/manifest.json']);
  });

  it.each(['/api/drive/charts', '/api/auth/session', '/api/auth/login'])('never intercepts or caches GET %s', async (path) => {
    const sw = load({});
    expect((await sw.dispatch(path)).intercepted).toBe(false);
    expect(sw.put).not.toHaveBeenCalled();
  });

  it('never intercepts non-GET requests', async () => {
    const sw = load({});
    expect((await sw.dispatch('/api/kundali', { method: 'POST' })).intercepted).toBe(false);
    expect((await sw.dispatch('/dashboard/saved', { method: 'POST', mode: 'navigate' })).intercepted).toBe(false);
    expect(sw.put).not.toHaveBeenCalled();
  });

  it('still caches successful calculator GETs for offline use', async () => {
    const sw = load({});
    await sw.dispatch('/api/panchang?date=2026-12-09&lat=17.385&lng=78.4867');
    expect(sw.put).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['redirected', { redirected: true }],
    ['not ok', { ok: false }],
  ])('does not cache a %s navigation response', async (_label, response) => {
    const sw = load(response);
    expect((await sw.dispatch('/login', { mode: 'navigate' })).intercepted).toBe(true);
    expect(sw.put).not.toHaveBeenCalled();
  });

  it('caches an ok, non-redirected navigation response for a public page', async () => {
    const sw = load({});
    await sw.dispatch('/login', { mode: 'navigate' });
    expect(sw.put).toHaveBeenCalledTimes(1);
  });

  // Review round 1 LOW-1: dashboard RSC payloads (mode 'cors') went to the cache-first branch.
  it.each([
    ['dashboard navigation', '/dashboard/panchang', { mode: 'navigate' }],
    ['dashboard root', '/dashboard', { mode: 'navigate' }],
    ['dashboard RSC fetch', '/dashboard/saved?_rsc=abc12', { mode: 'cors' }],
    ['RSC header on another path', '/', { mode: 'cors', headers: { RSC: '1' } }],
    ['_rsc query on another path', '/login?_rsc=xyz', { mode: 'cors' }],
  ])('never intercepts or caches a %s', async (_label, path, init) => {
    const sw = load({});
    expect((await sw.dispatch(path, init)).intercepted).toBe(false);
    expect(sw.put).not.toHaveBeenCalled();
  });

  it('still serves static assets cache-first', async () => {
    const sw = load({});
    expect((await sw.dispatch('/_next/static/chunks/app.js')).intercepted).toBe(true);
    expect(sw.put).toHaveBeenCalledTimes(1);
  });
});
