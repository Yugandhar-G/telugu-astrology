import { describe, expect, it } from 'vitest';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import { VIMSHOTTARI_SEQUENCE } from '@/lib/dasha';

describe('Telugu labels used by dasha', () => {
  it('every dasha lord has a Telugu planet name', () => {
    for (const { lord } of VIMSHOTTARI_SEQUENCE) {
      expect(TELUGU_LABELS.astrology.planets[lord]).toMatch(/\p{Script=Telugu}/u);
    }
  });
});
