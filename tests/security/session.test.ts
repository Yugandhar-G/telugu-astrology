import { describe, expect, it } from 'vitest';
import { SESSION_TTL_SECONDS, signSession, verifySession } from '@/lib/auth/session';
import { base64UrlToBytes, bytesToBase64Url } from '@/lib/auth/encoding';

const SECRET = 'x'.repeat(32);
const NOW = 1_800_000_000;

function flipFirstChar(segment: string): string {
  const bytes = base64UrlToBytes(segment)!;
  bytes[0] ^= 0x01;
  return bytesToBase64Url(bytes);
}

describe('session token', () => {
  it('round-trips with sub=owner and a 7-day TTL', async () => {
    const token = await signSession(SECRET, { now: NOW });
    const claims = await verifySession(token, SECRET, NOW);
    expect(claims).not.toBeNull();
    expect(claims!.sub).toBe('owner');
    expect(claims!.exp - claims!.iat).toBe(604800);
    expect(SESSION_TTL_SECONDS).toBe(604800);
  });

  it('rejects a flipped payload byte', async () => {
    const [v, payload, sig] = (await signSession(SECRET, { now: NOW })).split('.');
    expect(await verifySession(`${v}.${flipFirstChar(payload)}.${sig}`, SECRET, NOW)).toBeNull();
  });

  it('rejects a flipped signature byte', async () => {
    const [v, payload, sig] = (await signSession(SECRET, { now: NOW })).split('.');
    expect(await verifySession(`${v}.${payload}.${flipFirstChar(sig)}`, SECRET, NOW)).toBeNull();
  });

  it('rejects the wrong secret', async () => {
    const token = await signSession(SECRET, { now: NOW });
    expect(await verifySession(token, 'y'.repeat(32), NOW)).toBeNull();
  });

  it('rejects at exp and after exp', async () => {
    const token = await signSession(SECRET, { now: NOW });
    const exp = NOW + SESSION_TTL_SECONDS;
    expect(await verifySession(token, SECRET, exp - 1)).not.toBeNull();
    expect(await verifySession(token, SECRET, exp)).toBeNull();
    expect(await verifySession(token, SECRET, exp + 1)).toBeNull();
  });

  it('rejects iat more than 60 s in the future', async () => {
    const token = await signSession(SECRET, { now: NOW + 120 });
    expect(await verifySession(token, SECRET, NOW)).toBeNull();
  });

  it('rejects a TTL longer than 7 days even when correctly signed', async () => {
    const token = await signSession(SECRET, { now: NOW, ttlSeconds: SESSION_TTL_SECONDS + 1 });
    expect(await verifySession(token, SECRET, NOW)).toBeNull();
  });

  it('rejects a v2 prefix', async () => {
    const token = await signSession(SECRET, { now: NOW });
    expect(await verifySession(token.replace(/^v1\./, 'v2.'), SECRET, NOW)).toBeNull();
  });

  it.each([['a.b'], [''], [undefined], ['v1.!!!.***'], ['v1.%%%.abc'], ['v1.e30.'], ['a.b.c.d']])(
    'returns null and does not throw for %j',
    async (token) => {
      await expect(verifySession(token, SECRET, NOW)).resolves.toBeNull();
    }
  );

  it('rejects a validly signed non-JSON payload without throwing', async () => {
    // Sign "v1.<not json>" by hand with the right key.
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const payload = bytesToBase64Url(new TextEncoder().encode('not-json'));
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`v1.${payload}`)));
    await expect(verifySession(`v1.${payload}.${bytesToBase64Url(sig)}`, SECRET, NOW)).resolves.toBeNull();
  });
});
