import { describe, expect, it } from 'vitest';
import { getAuthConfig, type ValidAuthConfig } from '@/lib/auth/config';
import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyCredentials } from '@/lib/auth/password';

const SECRET = 'x'.repeat(32);

function config(env: Record<string, string>): ValidAuthConfig {
  const cfg = getAuthConfig({ AUTH_SECRET: SECRET, AUTH_EMAIL: 'owner@example.com', ...env });
  if (!cfg.ok) throw new Error(`config not ok: ${cfg.reason}`);
  return cfg;
}

describe('password hashing and credential check', () => {
  it('produces the documented hash format with default parameters', async () => {
    const hash = await hashPassword('s3cret-Synthetic');
    expect(hash).toMatch(/^scrypt:16384:8:1:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]{43}$/);
    expect(DEFAULT_SCRYPT_PARAMS).toMatchObject({ N: 16384, r: 8, p: 1 });
  });

  it('verifies the right password and rejects wrong password or email', async () => {
    const cfg = config({ AUTH_PASSWORD_HASH: await hashPassword('s3cret-Synthetic') });
    expect(await verifyCredentials(cfg, 'owner@example.com', 's3cret-Synthetic')).toBe(true);
    expect(await verifyCredentials(cfg, 'owner@example.com', 's3cret-synthetic')).toBe(false);
    expect(await verifyCredentials(cfg, 'other@example.com', 's3cret-Synthetic')).toBe(false);
  });

  it('accepts the email with different case and surrounding whitespace', async () => {
    const cfg = config({ AUTH_PASSWORD_HASH: await hashPassword('s3cret-Synthetic', { N: 1024 }) });
    expect(await verifyCredentials(cfg, '  OWNER@Example.COM ', 's3cret-Synthetic')).toBe(true);
  });

  it('supports the plaintext fallback', async () => {
    const cfg = config({ AUTH_PASSWORD: 'plain-Synthetic' });
    expect(await verifyCredentials(cfg, 'owner@example.com', 'plain-Synthetic')).toBe(true);
    expect(await verifyCredentials(cfg, 'owner@example.com', 'plain-Synthetic ')).toBe(false);
    expect(await verifyCredentials(cfg, 'nobody@example.com', 'plain-Synthetic')).toBe(false);
  });
});
