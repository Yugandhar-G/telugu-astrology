// Shared test helpers: synthetic env and NextRequest builders. Synthetic values only.

import { NextRequest } from 'next/server';
import { vi } from 'vitest';
import { signSession, SESSION_COOKIE } from '@/lib/auth/session';

export const SECRET = 'x'.repeat(32);
export const EMAIL = 'owner@example.com';
export const PASSWORD = 's3cret-Synthetic';
export const BASE = 'http://localhost:3000';

const AUTH_VARS = ['AUTH_SECRET', 'AUTH_EMAIL', 'AUTH_PASSWORD', 'AUTH_PASSWORD_HASH', 'BLOB_READ_WRITE_TOKEN'] as const;

/** Clears every auth/blob var, then sets the given ones (restore with vi.unstubAllEnvs). */
export function setEnv(values: Partial<Record<(typeof AUTH_VARS)[number] | 'NODE_ENV', string>>): void {
  for (const name of AUTH_VARS) vi.stubEnv(name, undefined);
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

export function configuredEnv(extra: Record<string, string> = {}): void {
  setEnv({ AUTH_SECRET: SECRET, AUTH_EMAIL: EMAIL, AUTH_PASSWORD: PASSWORD, BLOB_READ_WRITE_TOKEN: 'synthetic-token', ...extra });
}

export async function sessionCookie(secret = SECRET): Promise<string> {
  return `${SESSION_COOKIE}=${await signSession(secret)}`;
}

let ipCounter = 0;
/** A fresh client IP per call, so the module-level login throttle does not leak between tests. */
export function freshIp(): string {
  ipCounter += 1;
  return `203.0.113.${ipCounter % 250}`;
}

export function jsonRequest(
  path: string,
  body: unknown,
  opts: { method?: string; headers?: Record<string, string> } = {}
): NextRequest {
  return new NextRequest(`${BASE}${path}`, {
    method: opts.method ?? 'POST',
    headers: { 'content-type': 'application/json', host: 'localhost:3000', ...opts.headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

export function getRequest(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`${BASE}${path}`, { headers: { host: 'localhost:3000', ...headers } });
}
