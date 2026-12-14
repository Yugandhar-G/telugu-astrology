// Shared test helpers: synthetic env and NextRequest builders. Synthetic values only.

import { NextRequest } from 'next/server';
import { vi } from 'vitest';

export const BASE = 'http://localhost:3000';

const ENV_VARS = ['BLOB_READ_WRITE_TOKEN'] as const;

/** Clears the blob var, then sets the given ones (restore with vi.unstubAllEnvs). */
export function setEnv(values: Partial<Record<(typeof ENV_VARS)[number] | 'NODE_ENV', string>>): void {
  for (const name of ENV_VARS) vi.stubEnv(name, undefined);
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

/** Blob storage configured; no auth variables exist any more (the app is public). */
export function configuredEnv(extra: Record<string, string> = {}): void {
  setEnv({ BLOB_READ_WRITE_TOKEN: 'synthetic-token', ...extra });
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
