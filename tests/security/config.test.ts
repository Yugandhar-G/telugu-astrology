import { describe, expect, it } from 'vitest';
import { getAuthConfig, getSessionSecret } from '@/lib/auth/config';
import { hashPassword } from '@/lib/auth/password';

const SECRET = 'x'.repeat(32);

describe('getSessionSecret', () => {
  it('accepts 32+ chars and rejects shorter or missing', () => {
    expect(getSessionSecret({ AUTH_SECRET: SECRET })).toBe(SECRET);
    expect(getSessionSecret({ AUTH_SECRET: 'x'.repeat(31) })).toBeNull();
    expect(getSessionSecret({})).toBeNull();
  });
});

describe('getAuthConfig', () => {
  it('reports each missing or bad variable', () => {
    expect(getAuthConfig({})).toEqual({ ok: false, reason: 'missing-secret' });
    expect(getAuthConfig({ AUTH_SECRET: 'x'.repeat(31), AUTH_EMAIL: 'owner@example.com', AUTH_PASSWORD: 'p' })).toEqual({
      ok: false,
      reason: 'short-secret',
    });
    expect(getAuthConfig({ AUTH_SECRET: SECRET, AUTH_PASSWORD: 'p' })).toEqual({ ok: false, reason: 'missing-email' });
    expect(getAuthConfig({ AUTH_SECRET: SECRET, AUTH_EMAIL: 'owner@example.com' })).toEqual({
      ok: false,
      reason: 'missing-password',
    });
    expect(
      getAuthConfig({ AUTH_SECRET: SECRET, AUTH_EMAIL: 'owner@example.com', AUTH_PASSWORD_HASH: 'scrypt:bad' })
    ).toEqual({ ok: false, reason: 'bad-hash' });
  });

  it.each([
    'scrypt:16383:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // N not a power of 2
    'scrypt:16384:8:1:AA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // salt too short
    'scrypt:16384:8:1:AAAAAAAAAAAAAAAAAAAAAA:A+A/', // not base64url
    'bcrypt:16384:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  ])('rejects malformed hash %s', (hash) => {
    expect(getAuthConfig({ AUTH_SECRET: SECRET, AUTH_EMAIL: 'owner@example.com', AUTH_PASSWORD_HASH: hash })).toEqual({
      ok: false,
      reason: 'bad-hash',
    });
  });

  it('prefers the hash when both password variables are set, and normalises the email', async () => {
    const hash = await hashPassword('s3cret-Synthetic', { N: 1024 });
    const cfg = getAuthConfig({
      AUTH_SECRET: SECRET,
      AUTH_EMAIL: '  Owner@Example.com ',
      AUTH_PASSWORD_HASH: hash,
      AUTH_PASSWORD: 'other',
    });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    expect(cfg.password.kind).toBe('hash');
    expect(cfg.email).toBe('owner@example.com');
  });

  it('falls back to the plaintext password', () => {
    const cfg = getAuthConfig({ AUTH_SECRET: SECRET, AUTH_EMAIL: 'owner@example.com', AUTH_PASSWORD: 'plain-Synthetic' });
    expect(cfg).toMatchObject({ ok: true, password: { kind: 'plain', value: 'plain-Synthetic' } });
  });
});
