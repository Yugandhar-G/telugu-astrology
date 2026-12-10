import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { meanNodeLongitude, trueNodeLongitude } from '@/lib/astro/node';
import { calculateKundali } from '@/lib/vedic-math';
import { arcsecDiff, dateFromJdUt, reference } from './reference';

// Reference: Swiss Ephemeris 2.10.03 SE_TRUE_NODE / SE_MEAN_NODE (Moshier) via pyswisseph,
// tests/fixtures/swisseph-reference.json. Tolerances from the spec (about 1.4-2x the measured
// prototype error): sweep max 75" (measured 53.6" on the full 1502-row sweep), sweep mean 20"
// (measured 10.8"), positions rows 30" (measured 24.9" at 2100). The old 5-term series was off by
// up to 16.85' on the same sweep.
const timeAt = (jdUt: number) => Astronomy.MakeTime(dateFromJdUt(jdUt));

describe('true lunar node vs Swiss Ephemeris (A6)', () => {
  it('matches the 2000-2030 node sweep', () => {
    const errors = reference.nodeSweep2000to2030.rows.map(([jdUt, trueNode]) =>
      Math.abs(arcsecDiff(trueNodeLongitude(timeAt(jdUt)), trueNode)),
    );
    expect(errors.length).toBeGreaterThan(300);
    expect(Math.max(...errors)).toBeLessThanOrEqual(75);
    expect(errors.reduce((a, b) => a + b, 0) / errors.length).toBeLessThanOrEqual(20);
  });

  it.each(reference.positions.map(r => [r.utc, r] as const))('matches the tropical true node at %s', (_utc, row) => {
    expect(Math.abs(arcsecDiff(trueNodeLongitude(timeAt(row.jdUt)), row.trueNodeTrop))).toBeLessThanOrEqual(30);
  });

  it.each(reference.positions.map(r => [r.utc, r] as const))('kundali Rahu/Ketu (true) at %s', (_utc, row) => {
    const k = calculateKundali(dateFromJdUt(row.jdUt), { latitude: 17.385, longitude: 78.4867, timezone: 'UTC' }, 'true');
    const rahu = k.planets.find(p => p.name === 'Rahu')!.longitude;
    const ketu = k.planets.find(p => p.name === 'Ketu')!.longitude;
    expect(Math.abs(arcsecDiff(rahu, row.trueNodeSid))).toBeLessThanOrEqual(30);
    expect(Math.abs(arcsecDiff(ketu, rahu + 180))).toBeLessThan(1e-6);
  });

  it('keeps the mean node within its measured 15.8" of SE MEAN_NODE (unchanged formula)', () => {
    // Not in scope of A6; guards the move into src/lib/astro/node.ts. Tolerance 20" (measured 15.8").
    let max = 0;
    for (const [jdUt, , meanNode] of reference.nodeSweep2000to2030.rows) {
      max = Math.max(max, Math.abs(arcsecDiff(meanNodeLongitude(timeAt(jdUt)), meanNode)));
    }
    expect(max).toBeLessThanOrEqual(20);
  });
});
