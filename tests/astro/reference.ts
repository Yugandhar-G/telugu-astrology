// Typed access to tests/fixtures/swisseph-reference.json.
//
// Source of every value: Swiss Ephemeris 2.10.03 (pyswisseph 2.10.3.2, Moshier ephemeris,
// SIDM_LAHIRI) and Python zoneinfo tzdata, produced by scripts/dev/gen_reference.py in a venv
// outside the repo. Values are copied, never recomputed by TypeScript.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface AyanamsaRow {
  utc: string;
  jdUt: number;
  jdTt: number;
  meanDeg: number;
  trueDeg: number;
  nutLonArcsec: number;
}

export interface PositionRow {
  utc: string;
  jdUt: number;
  deltaTsec: number;
  sunTropTrue: number;
  moonTropTrue: number;
  sunSid: number;
  moonSid: number;
  trueNodeTrop: number;
  meanNodeTrop: number;
  trueNodeSid: number;
  meanNodeSid: number;
}

export interface DstRow {
  tz: string;
  local: string; // yyyy-MM-ddTHH:mm wall clock
  kind: string;
  fold0Utc: string;
  fold0OffsetMinutes: number;
  fold1Utc: string;
  fold1OffsetMinutes: number;
  expectedUtc: string;
}

export interface SunriseEvent {
  utc: string;
  local: string;
}

export interface SunriseRow {
  place: string;
  date: string;
  tz: string;
  localMidnightUtc: string;
  rise_upperLimbRefraction: SunriseEvent | null;
  set_upperLimbRefraction: SunriseEvent | null;
}

export interface KshayaMonthRow {
  startNewMoonUtc: string;
  sunSignAtStart: number;
  sunSignAtEnd: number;
}

export interface PanchangSegmentRow {
  index: number;
  endsAtUtc: string;
  endsAtLocal: string; // 'YYYY-MM-DD HH:MM:SS <abbr>(<offset>)' wall clock
}

export interface PanchangRow {
  place: string;
  date: string;
  tz: string;
  sunriseUtc: string;
  sunriseLocal: string;
  nextSunriseUtc: string;
  sunSidAtSunrise: number;
  moonSidAtSunrise: number;
  tithi: PanchangSegmentRow[];
  nakshatra: PanchangSegmentRow[];
  yoga: PanchangSegmentRow[];
  karana: PanchangSegmentRow[];
}

export interface NewMoonRow {
  startNewMoonUtc: string;
  nextNewMoonUtc: string;
  sunSidLonAtStart: number;
  sunSignAtStart: number;
  sunSignAtEnd: number;
  masaIndex: number;
  masa: string;
  isAdhika: boolean;
  followedByKshaya: boolean;
  firstCivilDayHyderabad: string;
  pratipadaEndUtc: string;
}

export interface MasaSamvatsaraRow {
  date: string;
  place: string;
  masaIndex: number;
  masa: string;
  isAdhika: boolean;
  monthFirstCivilDay: string;
  monthStartNewMoonUtc: string;
  ugadiOfLunarYear: string;
  lunarYear: number;
  samvatsaraIndex: number;
  samvatsara: string;
}

export interface Reference {
  meta: Record<string, string>;
  ayanamsa: AyanamsaRow[];
  ayanamsaSweep1900to2100: { columns: string[]; rows: [number, number, number][] };
  positions: PositionRow[];
  sunrise: SunriseRow[];
  dst: DstRow[];
  nodeSweep2000to2030: { columns: string[]; rows: [number, number, number][] };
  kshayaMonths: KshayaMonthRow[];
  panchang: PanchangRow[];
  newMoons: NewMoonRow[];
  masaSamvatsara: MasaSamvatsaraRow[];
  adhikaChaitraYears1900to2100: number[];
}

/** Coordinates of the fixture places (same values as scripts/dev/gen_reference.py). */
export const PLACES: Readonly<Record<string, { latitude: number; longitude: number }>> = {
  hyderabad: { latitude: 17.385, longitude: 78.4867 },
  newyork: { latitude: 40.7128, longitude: -74.006 },
  london: { latitude: 51.5074, longitude: -0.1278 },
  tromso: { latitude: 69.6492, longitude: 18.9553 },
};

const FIXTURE = fileURLToPath(new URL('../fixtures/swisseph-reference.json', import.meta.url));

export const reference: Reference = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Reference;

/** Julian Day (UT) -> JS Date. JD 2440587.5 is 1970-01-01T00:00:00Z. */
export function dateFromJdUt(jdUt: number): Date {
  return new Date((jdUt - 2440587.5) * 86_400_000);
}

/** Signed smallest difference a - b in arcseconds, for angles in degrees. */
export function arcsecDiff(a: number, b: number): number {
  const d = ((((a - b) % 360) + 540) % 360) - 180;
  return d * 3600;
}
