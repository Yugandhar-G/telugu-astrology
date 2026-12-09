/**
 * Panchang elements (tithi, karana, nakshatra, yoga) as segments with end times.
 *
 * Each element is floor(angle / span) of a steadily increasing angle:
 * - tithi:     Moon - Sun elongation / 12 deg     (30 per lunar month)
 * - karana:    Moon - Sun elongation / 6 deg      (60 per lunar month)
 * - nakshatra: sidereal Moon / (360/27) deg       (27)
 * - yoga:      sidereal (Sun + Moon) / (360/27)   (27)
 *
 * Boundaries are found on the unwrapped angle: march in steps of 0.05 d (no element can cross two
 * boundaries in 0.05 d: the fastest, karana, needs > 0.38 d for 6 deg), then bisect to 0.5 s.
 */
import * as Astronomy from 'astronomy-engine';
import { normalizeDegrees } from './angles';
import { KARANAS, NAKSHATRAS, TITHIS, YOGAS } from './names';
import { moonSunElongation, siderealMoonLongitude, siderealSunLongitude } from './positions';
import { formatWallClock, localDateString } from '../utils/timezone';

export type ElementKind = 'tithi' | 'karana' | 'nakshatra' | 'yoga';

export interface ElementSegment {
  /** tithi 0-29, karana 0-59, nakshatra 0-26, yoga 0-26. */
  index: number;
  /** English name, e.g. 'Shukla Pratipada', 'Bava', 'Jyeshtha', 'Dhriti'. */
  name: string;
  /** ISO-8601 UTC end instant. */
  endsAt: string;
  /** End as local 'h:mm a'; ', d MMM' appended when it falls on another civil day. */
  endsAtLocal: string;
}

const DAY_MS = 86_400_000;
const STEP_MS = 0.05 * DAY_MS;
const TOLERANCE_MS = 500;

interface ElementDefinition {
  span: number;
  count: number;
  angle: (t: Astronomy.AstroTime) => number;
  name: (index: number) => string;
}

/** 'Shukla Pratipada' ... 'Shukla Purnima', 'Krishna Pratipada' ... 'Krishna Amavasya'. */
export function tithiName(index: number): string {
  return `${index < 15 ? 'Shukla' : 'Krishna'} ${TITHIS[index]}`;
}

/** 0 Kimstughna; 1-56 the 7 movable karanas from Bava; 57 Shakuni, 58 Chatushpada, 59 Naga. */
export function karanaName(index: number): string {
  if (index === 0) return 'Kimstughna';
  if (index === 57) return 'Shakuni';
  if (index === 58) return 'Chatushpada';
  if (index === 59) return 'Naga';
  return KARANAS[(index - 1) % 7];
}

const ELEMENTS: Readonly<Record<ElementKind, ElementDefinition>> = {
  tithi: { span: 12, count: 30, angle: moonSunElongation, name: tithiName },
  karana: { span: 6, count: 60, angle: moonSunElongation, name: karanaName },
  nakshatra: { span: 360 / 27, count: 27, angle: siderealMoonLongitude, name: i => NAKSHATRAS[i] },
  yoga: {
    span: 360 / 27,
    count: 27,
    angle: t => normalizeDegrees(siderealSunLongitude(t) + siderealMoonLongitude(t)),
    name: i => YOGAS[i],
  },
};

/** Index of the element in force at `instant`. */
export function elementIndexAt(kind: ElementKind, instant: Date): number {
  const def = ELEMENTS[kind];
  return Math.floor(def.angle(Astronomy.MakeTime(instant)) / def.span) % def.count;
}

/**
 * Instants at which the element changes, starting with the element in force at `start` and
 * continuing until a change at or after `until` (so the last instant is >= until).
 */
export function elementBoundaries(kind: ElementKind, start: Date, until: Date): { startIndex: number; ends: Date[] } {
  const def = ELEMENTS[kind];
  const at = (ms: number) => def.angle(Astronomy.MakeTime(new Date(ms)));

  let a = start.getTime();
  let va = at(a);
  let ga = va; // unwrapped angle at a
  const startIndex = Math.floor(va / def.span) % def.count;
  let target = (Math.floor(va / def.span) + 1) * def.span;
  const ends: Date[] = [];

  for (;;) {
    const b = a + STEP_MS;
    const vb = at(b);
    const gb = ga + normalizeDegrees(vb - va);
    if (gb < target) {
      a = b;
      va = vb;
      ga = gb;
      continue;
    }
    let lo = a;
    let hi = b;
    while (hi - lo > TOLERANCE_MS) {
      const mid = (lo + hi) / 2;
      if (ga + normalizeDegrees(at(mid) - va) >= target) hi = mid;
      else lo = mid;
    }
    const end = new Date(Math.round((lo + hi) / 2));
    ends.push(end);
    if (end.getTime() >= until.getTime()) return { startIndex, ends };
    target += def.span; // never reached inside [a, b]: see the module comment
  }
}

/**
 * Segments of one element from `start` (the panchang reference instant) until the first change
 * at or after `until` (next sunrise). `civilDate` is the panchang day: an end on another civil
 * day gets its date appended in `endsAtLocal`.
 */
export function elementSegments(
  kind: ElementKind,
  start: Date,
  until: Date,
  tz: string | undefined,
  civilDate: string,
): ElementSegment[] {
  const def = ELEMENTS[kind];
  const { startIndex, ends } = elementBoundaries(kind, start, until);
  return ends.map((end, k) => {
    const index = (startIndex + k) % def.count;
    return {
      index,
      name: def.name(index),
      endsAt: end.toISOString(),
      endsAtLocal: formatWallClock(end, tz, localDateString(end, tz) !== civilDate),
    };
  });
}
