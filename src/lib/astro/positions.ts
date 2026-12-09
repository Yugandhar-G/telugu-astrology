import * as Astronomy from 'astronomy-engine';
import { normalizeDegrees } from './angles';
import { lahiriAyanamsaTrue } from './ayanamsa';

/**
 * Tropical, true-of-date (ecliptic and equinox of date, nutation included) geocentric
 * longitude in degrees.
 */
export function tropicalLongitude(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  if (body === Astronomy.Body.Sun) {
    return Astronomy.SunPosition(time).elon;
  }
  // GeoVector gives J2000 equatorial coordinates; Ecliptic() converts them to the true
  // ecliptic of date. For the Moon this is the same vector as GeoMoon.
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, time, true)).elon;
}

/** Sidereal (Lahiri, SE-compatible) longitude in degrees [0, 360). */
export function siderealLongitude(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  return normalizeDegrees(tropicalLongitude(body, time) - lahiriAyanamsaTrue(time));
}

export function siderealSunLongitude(time: Astronomy.AstroTime): number {
  return siderealLongitude(Astronomy.Body.Sun, time);
}

export function siderealMoonLongitude(time: Astronomy.AstroTime): number {
  return siderealLongitude(Astronomy.Body.Moon, time);
}
