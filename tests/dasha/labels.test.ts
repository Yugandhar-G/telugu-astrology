import { describe, expect, it } from 'vitest';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import { AUTH_MESSAGES } from '@/lib/auth/messages';
import { VIMSHOTTARI_SEQUENCE } from '@/lib/dasha';

describe('Telugu labels used by dasha and auth', () => {
  it('auth labels match the Telugu text in AUTH_MESSAGES (no drift)', () => {
    expect(TELUGU_LABELS.auth.notConfigured).toBe(AUTH_MESSAGES.notConfigured.te);
    expect(TELUGU_LABELS.auth.invalidCredentials).toBe(AUTH_MESSAGES.invalidCredentials.te);
    expect(TELUGU_LABELS.auth.tooManyAttempts).toBe(AUTH_MESSAGES.tooManyAttempts.te);
    expect(TELUGU_LABELS.auth.sessionExpired).toBe(AUTH_MESSAGES.sessionExpired.te);
  });

  it('every dasha lord has a Telugu planet name', () => {
    for (const { lord } of VIMSHOTTARI_SEQUENCE) {
      expect(TELUGU_LABELS.astrology.planets[lord]).toMatch(/\p{Script=Telugu}/u);
    }
  });
});
