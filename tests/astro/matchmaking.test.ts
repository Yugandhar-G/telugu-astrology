import { describe, expect, it } from 'vitest';
import { taraPoints, taraScore, varnaOfSign, varnaScore } from '@/lib/astro/matchmaking';
import { calculateMatchmaking } from '@/lib/vedic-math';

// Expected values derived by hand from the rules in spec-astro.md R-A9-1 / R-A9-2, not from the code:
// tara count = ((to - from + 27) % 27) + 1, r = count % 9 || 9, r in {3,5,7} -> 0 else 1.5, both ways.
// varna by Moon sign: water Brahmin, fire Kshatriya, earth Vaishya, air Shudra; 1 if groom >= bride.

const NAK_SPAN = 360 / 27;
const inNakshatra = (i: number) => i * NAK_SPAN + 1; // 1 deg into nakshatra i

describe('tara koota (A9)', () => {
  it.each([
    // [bride, groom, expected, why]
    [0, 2, 1.5, 'Ashwini/Krittika: count 3 vipat (0), back 26 -> r 8 (1.5)'],
    [0, 0, 3, 'same nakshatra: count 1 both ways'],
    [0, 4, 1.5, 'Ashwini/Mrigashira: count 5 (0), back 24 -> r 6 (1.5)'],
    [0, 6, 1.5, 'Ashwini/Punarvasu: count 7 (0), back 22 -> r 4 (1.5)'],
    [0, 7, 1.5, 'Ashwini/Pushya: count 8 (1.5), back 21 -> r 3 (0)'],
    [0, 1, 3, 'Ashwini/Bharani: count 2 (1.5), back 27 -> r 9 (1.5)'],
  ] as [number, number, number, string][])('bride %i groom %i -> %d (%s)', (bride, groom, expected) => {
    expect(taraScore(bride, groom)).toBe(expected);
    expect(taraScore(groom, bride)).toBe(expected); // symmetric by construction
    expect(calculateMatchmaking(inNakshatra(bride), inNakshatra(groom)).tara).toMatchObject({ score: expected, maxScore: 3 });
  });

  it('one-way points', () => {
    expect(taraPoints(0, 2)).toBe(0); // count 3
    expect(taraPoints(2, 0)).toBe(1.5); // count 26, r 8
    expect(taraPoints(0, 8)).toBe(1.5); // count 9, r 9
    expect(taraPoints(0, 13)).toBe(0); // count 14, r 5
  });
});

describe('varna koota (A9)', () => {
  it('maps Moon signs to varna by element', () => {
    // Karka, Vrischika, Meena Brahmin; Mesha, Simha, Dhanu Kshatriya; Vrishabha, Kanya, Makara
    // Vaishya; Mithuna, Tula, Kumbha Shudra.
    expect([3, 7, 11].map(varnaOfSign)).toEqual([0, 0, 0]);
    expect([0, 4, 8].map(varnaOfSign)).toEqual([1, 1, 1]);
    expect([1, 5, 9].map(varnaOfSign)).toEqual([2, 2, 2]);
    expect([2, 6, 10].map(varnaOfSign)).toEqual([3, 3, 3]);
  });

  it.each([
    [100, 10, 0, 'bride Karka (Brahmin), groom Mesha (Kshatriya)'],
    [10, 100, 1, 'bride Mesha (Kshatriya), groom Karka (Brahmin)'],
    [70, 310, 1, 'bride Mithuna, groom Kumbha (both Shudra)'],
    [40, 190, 0, 'bride Vrishabha (Vaishya), groom Tula (Shudra)'],
  ] as [number, number, number, string][])('bride %d deg, groom %d deg -> %i (%s)', (bride, groom, expected) => {
    expect(varnaScore(Math.floor(bride / 30), Math.floor(groom / 30))).toBe(expected);
    expect(calculateMatchmaking(bride, groom).varna).toMatchObject({ score: expected, maxScore: 1 });
  });
});

describe('calculateMatchmaking totals', () => {
  it('allows half points and keeps compatibility a rounded percentage', () => {
    const r = calculateMatchmaking(inNakshatra(0), inNakshatra(2));
    expect(r.tara.score).toBe(1.5);
    const sum = [r.varna, r.vashya, r.tara, r.yoni, r.grahaMaitri, r.gana, r.bhakoot, r.nadi]
      .reduce((a, k) => a + k.score, 0);
    expect(r.totalScore).toBe(sum);
    expect(r.totalScore % 1).toBe(0.5);
    expect(r.maxScore).toBe(36);
    expect(r.compatibility).toBe(Math.round((sum / 36) * 100));
  });
});

describe('tara score range (review round 1 Data F2)', () => {
  it('takes only 1.5 or 3 over all 729 ordered pairs: both directions cannot both be 3/5/7', () => {
    const counts = new Map<number, number>();
    for (let b = 0; b < 27; b++) {
      for (let g = 0; g < 27; g++) counts.set(taraScore(b, g), (counts.get(taraScore(b, g)) ?? 0) + 1);
    }
    expect(Object.fromEntries(counts)).toEqual({ '1.5': 486, '3': 243 });
  });
});
