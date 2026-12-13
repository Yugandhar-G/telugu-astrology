/**
 * Amanta chandramana calendar: lunar months from new moon to new moon, named from the
 * sidereal (Lahiri) solar sign, with adhika (no sankranti) and kshaya (two sankrantis) months,
 * and the samvatsara that changes at Ugadi (first civil day of nija Chaitra).
 *
 * Month and year boundaries are civil days at a given place: a month starts on the civil day of
 * the first sunrise after its new moon if Shukla Pratipada still runs at that sunrise, else on
 * the previous civil day (kshaya pratipada). A civil day belongs to the month whose first civil
 * day is the latest one on or before it. Rules match scripts/dev/gen_reference.py (`masa` in the
 * fixture meta).
 */
import * as Astronomy from 'astronomy-engine';
import { MASAS, MASAS_TE, SAMVATSARAS_TE } from './names';
import { moonSunElongation, siderealSunLongitude } from './positions';
import { panchangReferenceInstant } from './sunrise';
import { addCivilDays, localDateString } from '../utils/timezone';

export interface Place {
  latitude: number;
  longitude: number;
  /** IANA zone (or fixed offset) of the civil day; undefined -> Asia/Kolkata. */
  timezone?: string;
}

export interface LunarMonth {
  startNewMoon: Date;
  endNewMoon: Date;
  /** floor(Lahiri sidereal Sun longitude / 30) at the two bounding new moons, 0 = Mesha. */
  sunSignAtStart: number;
  sunSignAtEnd: number;
  /** 0 = Chaitra ... 11 = Phalguna. */
  masaIndex: number;
  /** No sankranti inside the month. */
  isAdhika: boolean;
  /** Two sankrantis inside the month: index of the second (absorbed) month, else null. */
  kshayaMasaIndex: number | null;
}

export interface LunarDate {
  month: LunarMonth;
  /** First civil day ('YYYY-MM-DD') of the month at the place. */
  monthFirstCivilDay: string;
  masaIndex: number;
  isAdhika: boolean;
  /** Regular month right after an adhika month of the same name. */
  isNija: boolean;
  kshayaMasaIndex: number | null;
  /** Gregorian year in which the current lunar year began. */
  lunarYear: number;
  /** Ugadi of `lunarYear` ('YYYY-MM-DD'). */
  ugadi: string;
  /** 0-59, 0 = Prabhava (1987). */
  samvatsaraIndex: number;
}

const DAY_MS = 86_400_000;
/** SearchMoonPhase was measured up to 41.3 s off Swiss Ephemeris; refine inside +-0.1 d. */
const REFINE_HALF_WINDOW_MS = 0.1 * DAY_MS;
const REFINE_TOLERANCE_MS = 500;
const SAMVATSARA_EPOCH_YEAR = 1987; // Prabhava

const addMs = (d: Date, ms: number) => new Date(d.getTime() + ms);

/** Moon minus Sun longitude in [0, 360) degrees at `date`: tithi = floor(value / 12). */
export function elongation(date: Date): number {
  return moonSunElongation(Astronomy.MakeTime(date));
}

/** Elongation in (-180, 180]: negative just before a new moon, positive just after. */
function signedElongation(date: Date): number {
  const e = elongation(date);
  return e > 180 ? e - 360 : e;
}

/** Bisection of the elongation zero crossing near an approximate new moon, to 0.5 s. */
export function refineNewMoon(seed: Date): Date {
  let lo = addMs(seed, -REFINE_HALF_WINDOW_MS).getTime();
  let hi = addMs(seed, REFINE_HALF_WINDOW_MS).getTime();
  if (!(signedElongation(new Date(lo)) < 0 && signedElongation(new Date(hi)) >= 0)) {
    throw new Error(`no new moon within 0.1 d of ${seed.toISOString()}`);
  }
  while (hi - lo > REFINE_TOLERANCE_MS) {
    const mid = (lo + hi) / 2;
    if (signedElongation(new Date(mid)) < 0) lo = mid;
    else hi = mid;
  }
  return new Date(Math.round((lo + hi) / 2));
}

function searchNewMoon(from: Date): Date {
  const found = Astronomy.SearchMoonPhase(0, from, 40);
  if (!found) throw new Error(`no new moon found after ${from.toISOString()}`);
  return found.date;
}

/** First (refined) new moon strictly after `t`. */
export function newMoonAfter(t: Date): Date {
  // Start 2 days early: the unrefined search may put a new moon just after t a few seconds before it.
  let seed = searchNewMoon(addMs(t, -2 * DAY_MS));
  let nm = refineNewMoon(seed);
  while (nm.getTime() <= t.getTime()) {
    seed = searchNewMoon(addMs(seed, DAY_MS));
    nm = refineNewMoon(seed);
  }
  return nm;
}

/**
 * The new moon after the new moon `nm`. Searching from nm + 1 day avoids getting `nm` itself back,
 * re-refined a fraction of a second later (consecutive new moons are > 29 days apart).
 */
export function nextNewMoon(nm: Date): Date {
  return newMoonAfter(addMs(nm, DAY_MS));
}

/** Latest (refined) new moon at or before `t`. */
export function newMoonAtOrBefore(t: Date): Date {
  let nm = newMoonAfter(addMs(t, -32 * DAY_MS));
  for (;;) {
    const next = nextNewMoon(nm);
    if (next.getTime() > t.getTime()) return nm;
    nm = next;
  }
}

function sunSign(date: Date): number {
  return Math.floor(siderealSunLongitude(Astronomy.MakeTime(date)) / 30);
}

/** The lunar month that begins at the (refined) new moon `startNewMoon`. */
export function lunarMonthStartingAt(startNewMoon: Date): LunarMonth {
  const endNewMoon = nextNewMoon(startNewMoon);
  const s1 = sunSign(startNewMoon);
  const s2 = sunSign(endNewMoon);
  const advance = (s2 - s1 + 12) % 12;
  return {
    startNewMoon,
    endNewMoon,
    sunSignAtStart: s1,
    sunSignAtEnd: s2,
    masaIndex: (s1 + 1) % 12,
    isAdhika: advance === 0,
    kshayaMasaIndex: advance === 2 ? (s1 + 2) % 12 : null,
  };
}

/** First civil day of the month starting at new moon `nm` (see module comment). */
export function monthFirstCivilDay(nm: Date, place: Place): string {
  const { latitude, longitude, timezone } = place;
  let day = localDateString(nm, timezone);
  let ref = panchangReferenceInstant(day, latitude, longitude, timezone).instant;
  if (ref.getTime() <= nm.getTime()) {
    day = addCivilDays(day, 1);
    ref = panchangReferenceInstant(day, latitude, longitude, timezone).instant;
  }
  // Shukla Pratipada = elongation 0-12 deg; the reference sunrise is < 2 days after the new moon.
  return elongation(ref) < 12 ? day : addCivilDays(day, -1);
}

/** Ugadi of Gregorian year `year`: first civil day of nija (non-adhika) Chaitra. */
export function ugadiOf(year: number, place: Place): string {
  // Chaitra's new moon has the Sun in sidereal Meena (from about 13 March in 1900-2100),
  // so starting at 20 February cannot skip it.
  let nm = newMoonAfter(new Date(Date.UTC(year, 1, 20)));
  for (let i = 0; i < 6; i++) {
    const month = lunarMonthStartingAt(nm);
    if (month.masaIndex === 0 && !month.isAdhika) return monthFirstCivilDay(nm, place);
    nm = month.endNewMoon;
  }
  throw new Error(`no nija Chaitra found for ${year}`);
}

export function samvatsaraIndexOf(lunarYear: number): number {
  return (((lunarYear - SAMVATSARA_EPOCH_YEAR) % 60) + 60) % 60;
}

/** Lunar month, adhika/nija/kshaya flags and samvatsara of the civil date `ymd` at `place`. */
export function lunarDateOf(ymd: string, place: Place): LunarDate {
  const { latitude, longitude, timezone } = place;
  // Any new moon after the next day's sunrise starts a month on a later civil day.
  const nextRef = panchangReferenceInstant(addCivilDays(ymd, 1), latitude, longitude, timezone).instant;
  let nm = newMoonAtOrBefore(nextRef);
  let firstDay = monthFirstCivilDay(nm, place);
  if (firstDay > ymd) {
    nm = newMoonAtOrBefore(addMs(nm, -DAY_MS));
    firstDay = monthFirstCivilDay(nm, place);
  }
  const month = lunarMonthStartingAt(nm);
  const previous = lunarMonthStartingAt(newMoonAtOrBefore(addMs(nm, -DAY_MS)));
  const isNija = previous.isAdhika && previous.masaIndex === month.masaIndex;

  const year = Number(ymd.slice(0, 4));
  const ugadiThisYear = ugadiOf(year, place);
  const lunarYear = ymd >= ugadiThisYear ? year : year - 1;
  const ugadi = lunarYear === year ? ugadiThisYear : ugadiOf(lunarYear, place);

  return {
    month,
    monthFirstCivilDay: firstDay,
    masaIndex: month.masaIndex,
    isAdhika: month.isAdhika,
    isNija,
    kshayaMasaIndex: month.kshayaMasaIndex,
    lunarYear,
    ugadi,
    samvatsaraIndex: samvatsaraIndexOf(lunarYear),
  };
}

/** English month name, e.g. 'Pausha'. */
export function masaName(index: number): string {
  return MASAS[index];
}

/**
 * Telugu display name of the month: "అధిక జ్యేష్ఠం", "నిజ జ్యేష్ఠం", "మార్గశిరం", or for a
 * kshaya month the combined name "పుష్యం-మాఘం (క్షయ)".
 */
export function masaDisplayTe(date: Pick<LunarDate, 'masaIndex' | 'isAdhika' | 'isNija' | 'kshayaMasaIndex'>): string {
  const name = MASAS_TE[date.masaIndex];
  if (date.kshayaMasaIndex !== null) return `${name}-${MASAS_TE[date.kshayaMasaIndex]} (క్షయ)`;
  if (date.isAdhika) return `అధిక ${name}`;
  if (date.isNija) return `నిజ ${name}`;
  return name;
}

export function samvatsaraNameTe(index: number): string {
  return SAMVATSARAS_TE[index];
}
