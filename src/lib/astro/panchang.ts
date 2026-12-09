/**
 * Daily panchang of a civil date at a place.
 *
 * - Reference instant: local sunrise of the civil date (upper limb + refraction, see sunrise.ts).
 *   If the Sun does not rise that day (polar night/day), 06:00 local wall time is used instead and
 *   `sunriseFallback` is true; sunrise/sunset, kalams and Abhijit are then '--:--'.
 * - tithi/paksha/nakshatra/yoga/karana: the element in force at the reference instant, plus the
 *   segments (with end times) until the next civil day's reference instant (next sunrise).
 * - vara: weekday of the civil date itself (never the server clock or "now" offset).
 * - masa/samvatsara: amanta lunar month and the samvatsara that changes at Ugadi (calendar.ts).
 * - teluguMasa: sidereal solar month (Sun's rasi) at the reference instant.
 * - Kalams: eighths of that day's sunrise..sunset (kalam.ts tables). Abhijit: 8th of the 15 daytime
 *   muhurtas, sunrise + 7/15 .. 8/15 of the daytime (shown every weekday).
 */
import * as Astronomy from 'astronomy-engine';
import { lunarDateOf, masaDisplayTe, samvatsaraNameTe } from './calendar';
import { elementSegments, type ElementKind, type ElementSegment } from './elements';
import { GULIKA_SEGMENT, kalamWindow, RAHU_SEGMENT, YAMAGANDA_SEGMENT } from './kalam';
import { MASAS_TE, SOLAR_MASAS_TE } from './names';
import { siderealSunLongitude } from './positions';
import { sixAmLocal, sunriseSunset } from './sunrise';
import { addCivilDays, civilWeekday, DEFAULT_TIMEZONE, formatWallClock } from '../utils/timezone';

export interface PanchangPlace {
  latitude: number;
  longitude: number;
  /** IANA zone of the place (fixed offsets also accepted); undefined -> Asia/Kolkata. */
  timezone?: string;
}

export interface TimeWindow {
  start: string;
  end: string;
}

export interface PanchangResult {
  // Legacy fields (unchanged meaning, now read at sunrise).
  tithi: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  vara: string;
  /** Telugu lunar month, prefixed 'అధిక ' / 'నిజ ', or 'పుష్యం-మాఘం (క్షయ)' for a kshaya month. */
  masa: string;
  teluguMasa: string;
  samvatsara: string;
  paksha: string;
  sunrise: string;
  sunset: string;
  rahuKalam: TimeWindow;
  yamagandam: TimeWindow;
  gulikaKalam: TimeWindow;
  abhijitMuhurtham: TimeWindow;
  // New fields.
  timezone: string;
  sunriseUtc: string | null;
  sunsetUtc: string | null;
  nextSunriseUtc: string | null;
  sunriseFallback: boolean;
  masaIndex: number;
  isAdhika: boolean;
  isNija: boolean;
  /** Telugu name of the month absorbed into a kshaya month, else null. */
  kshayaMasa: string | null;
  samvatsaraIndex: number;
  tithiSegments: ElementSegment[];
  nakshatraSegments: ElementSegment[];
  yogaSegments: ElementSegment[];
  karanaSegments: ElementSegment[];
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NO_TIME = '--:--';
const NO_WINDOW: TimeWindow = { start: NO_TIME, end: NO_TIME };

/** Panchang of the civil date `ymd` ('YYYY-MM-DD') at `place`. */
export function calculatePanchang(ymd: string, place: PanchangPlace): PanchangResult {
  const tz = place.timezone ?? DEFAULT_TIMEZONE;
  const { latitude, longitude } = place;

  const sun = sunriseSunset(ymd, latitude, longitude, tz);
  // Same rule as panchangReferenceInstant: sunrise, else 06:00 local (polar fallback).
  const start = sun.sunrise ?? sixAmLocal(ymd, tz);
  const until = sun.nextSunrise ?? sixAmLocal(addCivilDays(ymd, 1), tz);
  const segments = (kind: ElementKind) => elementSegments(kind, start, until, tz, ymd);

  const tithiSegments = segments('tithi');
  const nakshatraSegments = segments('nakshatra');
  const yogaSegments = segments('yoga');
  const karanaSegments = segments('karana');

  const weekday = civilWeekday(ymd);
  const lunar = lunarDateOf(ymd, { latitude, longitude, timezone: tz });
  const solarMonth = Math.floor(siderealSunLongitude(Astronomy.MakeTime(start)) / 30);

  const clock = (d: Date | null) => (d ? formatWallClock(d, tz) : NO_TIME);
  const window = (w: { start: Date; end: Date }): TimeWindow => ({ start: clock(w.start), end: clock(w.end) });

  let rahuKalam = NO_WINDOW;
  let yamagandam = NO_WINDOW;
  let gulikaKalam = NO_WINDOW;
  let abhijitMuhurtham = NO_WINDOW;
  const { sunrise, sunset } = sun;
  if (sunrise && sunset && sunset.getTime() > sunrise.getTime()) {
    rahuKalam = window(kalamWindow(sunrise, sunset, RAHU_SEGMENT[weekday]));
    yamagandam = window(kalamWindow(sunrise, sunset, YAMAGANDA_SEGMENT[weekday]));
    gulikaKalam = window(kalamWindow(sunrise, sunset, GULIKA_SEGMENT[weekday]));
    const muhurta = (sunset.getTime() - sunrise.getTime()) / 15;
    abhijitMuhurtham = window({
      start: new Date(sunrise.getTime() + 7 * muhurta),
      end: new Date(sunrise.getTime() + 8 * muhurta),
    });
  }

  const tithiIndex = tithiSegments[0].index;
  return {
    tithi: tithiSegments[0].name,
    nakshatra: nakshatraSegments[0].name,
    yoga: yogaSegments[0].name,
    karana: karanaSegments[0].name,
    vara: WEEKDAYS[weekday],
    masa: masaDisplayTe(lunar),
    teluguMasa: SOLAR_MASAS_TE[solarMonth],
    samvatsara: samvatsaraNameTe(lunar.samvatsaraIndex),
    paksha: tithiIndex < 15 ? 'Shukla' : 'Krishna',
    sunrise: clock(sun.sunrise),
    sunset: clock(sun.sunset),
    rahuKalam,
    yamagandam,
    gulikaKalam,
    abhijitMuhurtham,
    timezone: tz,
    sunriseUtc: sun.sunrise?.toISOString() ?? null,
    sunsetUtc: sun.sunset?.toISOString() ?? null,
    nextSunriseUtc: sun.nextSunrise?.toISOString() ?? null,
    sunriseFallback: sun.sunrise === null,
    masaIndex: lunar.masaIndex,
    isAdhika: lunar.isAdhika,
    isNija: lunar.isNija,
    kshayaMasa: lunar.kshayaMasaIndex === null ? null : MASAS_TE[lunar.kshayaMasaIndex],
    samvatsaraIndex: lunar.samvatsaraIndex,
    tithiSegments,
    nakshatraSegments,
    yogaSegments,
    karanaSegments,
  };
}
