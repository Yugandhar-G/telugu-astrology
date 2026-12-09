import * as Astronomy from 'astronomy-engine';

/**
 * Lahiri (Chitrapaksha) ayanamsa, reproducing Swiss Ephemeris SE_SIDM_LAHIRI.
 *
 * Swiss Ephemeris defines Lahiri by its value at the epoch t0 = JD 2435553.5 (TT,
 * 1956-03-21) and carries it to other dates with the precession in longitude. Here:
 *
 *   mean(t) = A0 + pA(T) - pA(T0)
 *   pA(T)   = (5028.796195 T + 1.1054348 T^2 + 0.00007964 T^3
 *              - 0.000023857 T^4 - 0.0000000383 T^5) arcsec
 *             (IAU 2006 general precession in longitude, Capitaine et al. 2003)
 *   T       = Julian centuries of TT from J2000 (AstroTime.tt / 36525)
 *   A0      = 23.245560954594623 deg = SE Lahiri at t0 without nutation
 *             (swe_get_ayanamsa with SEFLG_NONUT, Swiss Ephemeris 2.10.03)
 *
 * Two values exist and both are exported:
 * - `lahiriAyanamsaMean` (no nutation) is what Swiss Ephemeris returns from
 *   swe_get_ayanamsa_ut and what is displayed as "Lahiri ayanamsa".
 * - `lahiriAyanamsaTrue` = mean + nutation in longitude (astronomy-engine IAU 2000B).
 *   Subtract this one from TRUE-of-date tropical longitudes (astronomy-engine
 *   SunPosition / Ecliptic results) to get SE-compatible sidereal longitudes.
 *
 * Measured against SE 2.10.03 1900-2100 (tests/astro/ayanamsa.test.ts):
 * mean <= 0.0004", true <= 0.15" (the IAU 2000B vs SE nutation model difference).
 */

const J2000_JD = 2451545.0;
const LAHIRI_T0_JD = 2435553.5;
const LAHIRI_MEAN_AT_T0_DEG = 23.245560954594623;
const T0_CENTURIES = (LAHIRI_T0_JD - J2000_JD) / 36525;

/** IAU 2006 general precession in longitude, degrees, T in Julian centuries TT from J2000. */
function generalPrecessionDeg(T: number): number {
  const arcsec =
    5028.796195 * T +
    1.1054348 * T ** 2 +
    0.00007964 * T ** 3 -
    0.000023857 * T ** 4 -
    0.0000000383 * T ** 5;
  return arcsec / 3600;
}

/** Lahiri ayanamsa without nutation (SE `swe_get_ayanamsa_ut` convention), degrees. */
export function lahiriAyanamsaMean(time: Astronomy.AstroTime): number {
  const T = time.tt / 36525;
  return LAHIRI_MEAN_AT_T0_DEG + generalPrecessionDeg(T) - generalPrecessionDeg(T0_CENTURIES);
}

/** Lahiri ayanamsa including nutation in longitude, degrees. Use for true-of-date longitudes. */
export function lahiriAyanamsaTrue(time: Astronomy.AstroTime): number {
  return lahiriAyanamsaMean(time) + Astronomy.e_tilt(time).dpsi / 3600;
}
