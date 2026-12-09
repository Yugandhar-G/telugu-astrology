import { describe, expect, it } from 'vitest';
import { NAKSHATRAS } from '@/lib/astro/names';
import { findNakshatraByName, NAKSHATRA_DATA } from '@/lib/constants/nakshatra-data';
import { translateToTelugu } from '@/lib/constants/telugu-labels';

// Telugu spelling మృగశిర is the one already used in telugu-labels.ts and nakshatra-data.ts.
describe('nakshatra Telugu labels (Mrigashira fix)', () => {
  it('translates both spellings of Mrigashira', () => {
    expect(translateToTelugu('Mrigashira')).toBe('మృగశిర');
    expect(translateToTelugu('Mrigashirsha')).toBe('మృగశిర');
  });

  it('keeps the API spelling unchanged', () => {
    expect(NAKSHATRAS).toHaveLength(27);
    expect(NAKSHATRAS[4]).toBe('Mrigashira');
  });

  it.each(NAKSHATRAS.map((n, i) => [n, i] as const))('%s translates to Telugu and resolves in nakshatra-data', (name, index) => {
    const te = translateToTelugu(name);
    expect(te).not.toBe(name);
    expect(te).toMatch(/[\u0C00-\u0C7F]/); // Telugu block
    // nakshatra-data is ordered Ashwini..Revati like NAKSHATRAS; the name lookup must hit the same entry.
    expect(findNakshatraByName(name)).toBe(NAKSHATRA_DATA[index]);
  });
});
