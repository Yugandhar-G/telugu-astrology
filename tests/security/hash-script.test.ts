import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getAuthConfig } from '@/lib/auth/config';
import { verifyCredentials } from '@/lib/auth/password';

const SCRIPT = fileURLToPath(new URL('../../scripts/dev/hash-password.mjs', import.meta.url));

function run(input: string) {
  return spawnSync(process.execPath, [SCRIPT], { input, encoding: 'utf8' });
}

describe('scripts/dev/hash-password.mjs', () => {
  it('reads the password from stdin and prints a hash that verifyCredentials accepts', async () => {
    const out = run('s3cret-Synthetic\n');
    expect(out.status).toBe(0);
    const match = /^AUTH_PASSWORD_HASH=(scrypt:16384:8:1:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]{43})\n$/.exec(out.stdout);
    expect(match).not.toBeNull();
    const cfg = getAuthConfig({ AUTH_SECRET: 'x'.repeat(32), AUTH_EMAIL: 'owner@example.com', AUTH_PASSWORD_HASH: match![1] });
    if (!cfg.ok) throw new Error(cfg.reason);
    expect(await verifyCredentials(cfg, 'owner@example.com', 's3cret-Synthetic')).toBe(true);
    expect(await verifyCredentials(cfg, 'owner@example.com', 's3cret-Synthetic\n')).toBe(false);
  });

  it('fails on empty input', () => {
    const out = run('');
    expect(out.status).toBe(1);
    expect(out.stdout).toBe('');
  });
});
