import * as Astronomy from 'astronomy-engine';
import { addCivilDays, localMidnightUtc, localWallTimeToUtc } from '../utils/timezone';

/**
 * Sunrise and sunset of a civil day.
 *
 * Definition: upper limb of the Sun on the horizon with standard atmospheric refraction, observer
 * at sea level (astronomy-engine SearchRiseSet with height 0). This is the Swiss Ephemeris
 * `rise_trans` default (upper limb + refraction at 1013.25 hPa, 15 C), not the "hindu rising"
 * variant (disc centre, no refraction), which is about 4 min later in Hyderabad.
 *
 * The civil day is [local midnight, next local midnight) in `tz` (23 or 25 h on DST change days).
 * An event that does not happen inside that window (polar day/night) is null.
 */
export interface CivilDaySun {
  sunrise: Date | null;
  sunset: Date | null;
  /** Sunrise of the following civil day (end of this panchang day), or null if there is none. */
  nextSunrise: Date | null;
}

const DAY_MS = 86_400_000;

function searchWithinDay(direction: 1 | -1, observer: Astronomy.Observer, ymd: string, tz: string | undefined): Date | null {
  const start = localMidnightUtc(ymd, tz);
  const end = localMidnightUtc(addCivilDays(ymd, 1), tz);
  const limitDays = (end.getTime() - start.getTime()) / DAY_MS;
  const event = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, direction, start, limitDays);
  return event && event.date.getTime() < end.getTime() ? event.date : null;
}

/** Sunrise, sunset and next-day sunrise for the civil date `ymd` ('YYYY-MM-DD') at a place. */
export function sunriseSunset(ymd: string, latitude: number, longitude: number, tz: string | undefined): CivilDaySun {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  return {
    sunrise: searchWithinDay(+1, observer, ymd, tz),
    sunset: searchWithinDay(-1, observer, ymd, tz),
    nextSunrise: searchWithinDay(+1, observer, addCivilDays(ymd, 1), tz),
  };
}

/** Sunrise of the civil date only (no sunset/next-day search). */
export function sunriseOf(ymd: string, latitude: number, longitude: number, tz: string | undefined): Date | null {
  return searchWithinDay(+1, new Astronomy.Observer(latitude, longitude, 0), ymd, tz);
}

/**
 * Instant at which a civil day's panchang is read: local sunrise, or 06:00 local wall time
 * when the Sun does not rise that day (polar fallback).
 */
export function panchangReferenceInstant(
  ymd: string,
  latitude: number,
  longitude: number,
  tz: string | undefined,
): { instant: Date; isSunrise: boolean } {
  const sunrise = sunriseOf(ymd, latitude, longitude, tz);
  if (sunrise) return { instant: sunrise, isSunrise: true };
  return { instant: sixAmLocal(ymd, tz), isSunrise: false };
}

/** 06:00 local wall time of `ymd` (DST policy of localWallTimeToUtc). */
export function sixAmLocal(ymd: string, tz: string | undefined): Date {
  const [year, month, day] = ymd.split('-').map(Number);
  return localWallTimeToUtc({ year, month, day, hour: 6, minute: 0, second: 0 }, tz).utc;
}
