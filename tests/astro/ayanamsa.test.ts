import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { lahiriAyanamsaMean, lahiriAyanamsaTrue } from '@/lib/astro/ayanamsa';
import { siderealMoonLongitude, siderealSunLongitude } from '@/lib/astro/positions';
import { calculateKundali } from '@/lib/vedic-math';
import { arcsecDiff, dateFromJdUt, reference } from './reference';

// Reference: Swiss Ephemeris 2.10.03 SIDM_LAHIRI via pyswisseph (tests/fixtures/swisseph-reference.json).
// meanDeg = swe_get_ayanamsa_ut (no nutation); trueDeg = swe_get_ayanamsa_ex_ut (with nutation).
// Tolerances: mean 0.01" (prototype measured 0.0004"), true 0.5" (measured 0.145", the
// IAU 2000B nutation in astronomy-engine vs the SE nutation model).
const MEAN_TOL_ARCSEC = 0.01;
const TRUE_TOL_ARCSEC = 0.5;

const timeAt = (jdUt: number) => Astronomy.MakeTime(dateFromJdUt(jdUt));

describe('Lahiri ayanamsa vs Swiss Ephemeris (A7)', () => {
  it('matches the 1900-2100 yearly sweep (every 4th year in the fixture)', () => {
    let maxMean = 0;
    let maxTrue = 0;
    for (const [jdUt, mean, tru] of reference.ayanamsaSweep1900to2100.rows) {
      const t = timeAt(jdUt);
      maxMean = Math.max(maxMean, Math.abs(arcsecDiff(lahiriAyanamsaMean(t), mean)));
      maxTrue = Math.max(maxTrue, Math.abs(arcsecDiff(lahiriAyanamsaTrue(t), tru)));
    }
    expect(maxMean).toBeLessThanOrEqual(MEAN_TOL_ARCSEC);
    expect(maxTrue).toBeLessThanOrEqual(TRUE_TOL_ARCSEC);
  });

  it.each(reference.ayanamsa.map(r => [r.utc, r] as const))('matches SE at %s', (_utc, row) => {
    const t = timeAt(row.jdUt);
    expect(Math.abs(arcsecDiff(lahiriAyanamsaMean(t), row.meanDeg))).toBeLessThanOrEqual(MEAN_TOL_ARCSEC);
    expect(Math.abs(arcsecDiff(lahiriAyanamsaTrue(t), row.trueDeg))).toBeLessThanOrEqual(TRUE_TOL_ARCSEC);
  });
});

// Sidereal Sun/Moon (UT input). Sun: 2.5" up to 2050 (measured 1.8"), 5" at 2100 (measured 3.9").
// Moon: 3.5" for these 11 fixture rows up to 2026 (measured max 2.3" on them). The rows are sparse,
// so this is not the accuracy for every date. Dense SE sweeps (review rounds 1-2) give up to ~3.5"
// for 1900-2020, mostly a lunar-model difference (Delta-T within ~3 s there), then 4.7" in 2026 and
// ~6" by 2029-2030 as astronomy-engine's Delta-T runs 4-9 s above SE's (~0.55"/s). Display is
// unaffected (1-minute precision). See README "Reference data".
// The 2050 and 2100 rows are excluded for the Moon: the
// Delta-T models differ (astronomy-engine minus SE: +19.2 s in 2050, +111.4 s in 2100) and the
// Moon moves ~0.55"/s, so the UT-input error there (11"/69") is a time-scale difference, not a
// formula defect.
const year = (utc: string) => Number(utc.slice(0, 4));
const sunTol = (utc: string) => (year(utc) <= 2050 ? 2.5 : 5);
const moonRows = reference.positions.filter(r => year(r.utc) <= 2026);

describe('sidereal Sun and Moon vs Swiss Ephemeris (A7)', () => {
  it('has Moon rows to check', () => {
    expect(moonRows.length).toBe(11);
  });

  it.each(reference.positions.map(r => [r.utc, r] as const))('Sun at %s', (_utc, row) => {
    const t = timeAt(row.jdUt);
    expect(Math.abs(arcsecDiff(siderealSunLongitude(t), row.sunSid))).toBeLessThanOrEqual(sunTol(row.utc));
  });

  it.each(moonRows.map(r => [r.utc, r] as const))('Moon at %s', (_utc, row) => {
    const t = timeAt(row.jdUt);
    expect(Math.abs(arcsecDiff(siderealMoonLongitude(t), row.moonSid))).toBeLessThanOrEqual(3.5);
  });

  it.each(reference.positions.map(r => [r.utc, r] as const))('calculateKundali Sun/Moon at %s', (_utc, row) => {
    const k = calculateKundali(dateFromJdUt(row.jdUt), { latitude: 17.385, longitude: 78.4867, timezone: 'UTC' });
    const lon = (name: string) => k.planets.find(p => p.name === name)!.longitude;
    expect(Math.abs(arcsecDiff(lon('Sun'), row.sunSid))).toBeLessThanOrEqual(sunTol(row.utc));
    if (year(row.utc) <= 2026) {
      expect(Math.abs(arcsecDiff(lon('Moon'), row.moonSid))).toBeLessThanOrEqual(3.5);
    }
  });
});
