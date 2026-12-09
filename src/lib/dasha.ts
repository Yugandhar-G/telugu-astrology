/**
 * Vimshottari dasha (mahadasha / antardasha / pratyantardasha) from the sidereal
 * (Lahiri) Moon longitude at birth.
 *
 * Pure and UI-independent: this module imports nothing. The caller supplies the
 * sidereal Moon longitude (degrees) and the birth instant as a UTC `Date`; the
 * result uses English lord keys only. For Telugu names, use
 * `TELUGU_LABELS.astrology.planets[lord]`; for headings, `TELUGU_LABELS.dasha`.
 *
 * Method (longitude / proportional method):
 * - The zodiac is split into 27 nakshatras of 13°20′. The birth nakshatra index n
 *   (0-26) is floor(moon * 27 / 360), and its lord is VIMSHOTTARI_SEQUENCE[n mod 9].
 * - elapsedFraction is the part of the nakshatra the Moon has already traversed.
 *   The balance at birth is (1 - elapsedFraction) * lordYears dasha-years.
 * - The birth mahadasha's nominal start is birth - elapsedFraction * lordYears,
 *   which is before (or at) birth. Periods are never clipped at birth: sub-periods
 *   that end before birth are kept and flagged `beforeBirth: true`, and the one
 *   running at birth is flagged `containsBirth: true`. The UI decides how to show them.
 * - Exactly 9 mahadashas are generated, from nominalStart to nominalStart + 120
 *   dasha-years (at least 100 years after birth). There is no 10th wrap-around period.
 * - Antardasha j of a mahadasha lasts MD years * AD years / 120 and the sequence
 *   starts at the mahadasha lord; pratyantardashas subdivide an antardasha the same
 *   way, starting at the antardasha lord.
 *
 * Boundary rule (no chained additions):
 * every boundary is tick(N) = Math.round(nominalStartMs + N * unitMs), with
 * unitMs = one dasha-year / 14400 (1/120²) and N an exact integer (≤ 1,728,000).
 * MD k starts at N = 14400 * (years of the MDs before it); AD j adds
 * 120 * MD years * (years of the ADs before it); PD q adds MD years * AD years *
 * (years of the PDs before it). Each end is the next start's N. Consequently
 * siblings are contiguous to the millisecond, the first child starts with its
 * parent, the last child ends with its parent, and boundaries are identical for
 * levels 1, 2 and 3 (so a client may recompute deeper levels and match the server).
 *
 * Balance Y/M/D (`balanceAtBirth.ymd`) uses the traditional 12 × 30-day convention,
 * independent of the selected year length.
 *
 * Known difference vs AstroSage: for 23 Aug 1979 23:53:18 IST, Delhi, our
 * mahadasha ends are about 2.9-3.7 days earlier than AstroSage's printed dates
 * (antardashas up to about 4.3 days). About 2.5 days come from AstroSage's Moon being
 * 16.3″ smaller than Swiss Ephemeris Lahiri; about 1.2 days come from AstroSage adding
 * Y/M/D on the civil calendar, whereas this module uses fixed-length dasha years.
 *
 * Dates in the result are ISO-8601 UTC strings with millisecond precision. This
 * keeps the result JSON-safe (API responses, localStorage, client recomputation)
 * without Date revival, and identical on server and client. All arithmetic is done
 * in UTC millisecond numbers.
 */

export type DashaLord = 'Ketu' | 'Venus' | 'Sun' | 'Moon' | 'Mars' | 'Rahu' | 'Jupiter' | 'Saturn' | 'Mercury';

/** Vimshottari order and mahadasha lengths in dasha-years (sum 120). */
export const VIMSHOTTARI_SEQUENCE: ReadonlyArray<{ readonly lord: DashaLord; readonly years: number }> =
  Object.freeze([
    Object.freeze({ lord: 'Ketu', years: 7 }),
    Object.freeze({ lord: 'Venus', years: 20 }),
    Object.freeze({ lord: 'Sun', years: 6 }),
    Object.freeze({ lord: 'Moon', years: 10 }),
    Object.freeze({ lord: 'Mars', years: 7 }),
    Object.freeze({ lord: 'Rahu', years: 18 }),
    Object.freeze({ lord: 'Jupiter', years: 16 }),
    Object.freeze({ lord: 'Saturn', years: 19 }),
    Object.freeze({ lord: 'Mercury', years: 17 }),
  ] as const);

export const VIMSHOTTARI_TOTAL_YEARS = 120;

export type DashaYearLength = 'julian' | 'gregorian' | 'sidereal' | 'savana';

/** Length of one dasha-year in days, per convention. */
export const DASHA_YEAR_LENGTHS: Readonly<Record<DashaYearLength, number>> = Object.freeze({
  /** 365.25 days: the common software default (JHora/AstroSage-style day counts). */
  julian: 365.25,
  /** 365.2425 days: the mean Gregorian civil year. */
  gregorian: 365.2425,
  /** 365.256363004 days: the IAU sidereal year. */
  sidereal: 365.256363004,
  /** 360 days: the savana / "prophetic" year (12 × 30 days) used by some traditional texts. */
  savana: 360,
});

export const DEFAULT_DASHA_YEAR_LENGTH: DashaYearLength = 'julian';

/** 1 = mahadashas only, 2 = + antardashas, 3 = + pratyantardashas. */
export type DashaLevel = 1 | 2 | 3;

export interface DashaPeriodBase {
  lord: DashaLord;
  /** ISO-8601 UTC, ms precision, e.g. '1992-12-01T02:33:57.580Z'. Nominal, never clipped at birth. */
  start: string;
  /** ISO-8601 UTC, exclusive. */
  end: string;
  /** (endMs - startMs) / 86_400_000 */
  durationDays: number;
  /** endMs <= birthMs */
  beforeBirth: boolean;
  /** startMs <= birthMs < endMs */
  containsBirth: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- named leaf type required by the spec (R-B-1)
export interface Pratyantardasha extends DashaPeriodBase {}

export interface Antardasha extends DashaPeriodBase {
  /** Present iff levels === 3. */
  pratyantardashas?: Pratyantardasha[];
}

export interface Mahadasha extends DashaPeriodBase {
  years: number;
  /** Present iff levels >= 2. */
  antardashas?: Antardasha[];
}

export interface VimshottariInput {
  /** Sidereal Moon longitude in degrees; any finite value, normalised to [0, 360). */
  moonLongitude: number;
  /** Birth instant. */
  birth: Date;
}

export interface VimshottariOptions {
  /** Default 'julian'. */
  yearLength?: DashaYearLength;
  /** Default 2. */
  levels?: DashaLevel;
}

export interface VimshottariResult {
  method: 'vimshottari-moon-longitude';
  input: { moonLongitude: number; birthUtc: string; yearLength: DashaYearLength; levels: DashaLevel };
  yearLengthDays: number;
  /** 0-26 */
  birthNakshatraIndex: number;
  birthNakshatraLord: DashaLord;
  /** [0, 1) */
  elapsedFraction: number;
  balanceAtBirth: {
    lord: DashaLord;
    years: number;
    days: number;
    ymd: { years: number; months: number; days: number };
  };
  /** Start of the birth mahadasha (before or at birth). */
  nominalStart: string;
  /** nominalStart + 120 dasha-years. */
  end: string;
  /** Exactly 9; the first is the birth nakshatra lord. */
  mahadashas: Mahadasha[];
}

export interface CurrentDashaRef {
  /** Position in the parent array. */
  index: number;
  lord: DashaLord;
  start: string;
  end: string;
}

export interface CurrentDasha {
  mahadasha: CurrentDashaRef;
  antardasha: CurrentDashaRef | null;
  pratyantardasha: CurrentDashaRef | null;
}

const DAY_MS = 86_400_000;
const SEQUENCE_LENGTH = VIMSHOTTARI_SEQUENCE.length; // 9
/** Ticks per dasha-year: 120², so every MD/AD/PD boundary is an integer tick count. */
const TICKS_PER_YEAR = VIMSHOTTARI_TOTAL_YEARS * VIMSHOTTARI_TOTAL_YEARS;

function isYearLength(value: unknown): value is DashaYearLength {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DASHA_YEAR_LENGTHS, value);
}

function isLevel(value: unknown): value is DashaLevel {
  return value === 1 || value === 2 || value === 3;
}

/**
 * Normalises to [0, 360). `x % 360` (IEEE remainder) is exact, so values already in
 * [0, 360) come back bit-identical; 360 is added only to negative remainders. The
 * literal `((x % 360) + 360) % 360` is avoided on purpose: the +360/−360 round trip
 * perturbs in-range values (137.817311 → 137.81731100000002, and 40/3 falls just below
 * the nakshatra-1 boundary). A tiny negative x can round to exactly 360, hence the guard.
 */
function normaliseLongitude(x: number): number {
  let moon = x % 360;
  if (moon < 0) moon += 360;
  // `=== 0` also maps -0 to +0.
  return moon === 360 || moon === 0 ? 0 : moon;
}

/** 12 × 30-day Y/M/D split of a year count, with carry. */
function toYmd(b: number): { years: number; months: number; days: number } {
  let years = Math.floor(b);
  const monthsExact = (b - years) * 12;
  let months = Math.floor(monthsExact);
  let days = Math.round((monthsExact - months) * 30);
  if (days === 30) {
    days = 0;
    months += 1;
  }
  if (months === 12) {
    months = 0;
    years += 1;
  }
  return { years, months, days };
}

/**
 * Computes the Vimshottari dasha cycle that contains the birth.
 * @throws RangeError on a non-finite longitude, an invalid birth Date, an unknown
 *   yearLength, a levels value other than 1/2/3, or a cycle outside the Date range.
 */
export function computeVimshottari(input: VimshottariInput, options: VimshottariOptions = {}): VimshottariResult {
  const { moonLongitude, birth } = input;
  const yearLength = options.yearLength ?? DEFAULT_DASHA_YEAR_LENGTH;
  const levels = options.levels ?? 2;

  if (!Number.isFinite(moonLongitude)) throw new RangeError('moonLongitude must be a finite number');
  if (!(birth instanceof Date) || Number.isNaN(birth.getTime())) throw new RangeError('birth must be a valid Date');
  if (!isYearLength(yearLength)) throw new RangeError('yearLength must be one of julian, gregorian, sidereal, savana');
  if (!isLevel(levels)) throw new RangeError('levels must be 1, 2 or 3');

  const birthMs = birth.getTime();
  const moon = normaliseLongitude(moonLongitude);
  const pos = (moon * 27) / 360;
  const nak = Math.min(26, Math.floor(pos));
  const elapsed = pos - nak;
  const lordIdx = nak % SEQUENCE_LENGTH;
  const lordYears = VIMSHOTTARI_SEQUENCE[lordIdx].years;

  const yearLengthDays = DASHA_YEAR_LENGTHS[yearLength];
  const yearMs = yearLengthDays * DAY_MS;
  const nominalStartMs = Math.round(birthMs - elapsed * lordYears * yearMs);
  const unitMs = yearMs / TICKS_PER_YEAR;
  const tick = (n: number): number => Math.round(nominalStartMs + n * unitMs);

  const cycleEndMs = tick(VIMSHOTTARI_TOTAL_YEARS * TICKS_PER_YEAR);
  if (Number.isNaN(new Date(nominalStartMs).getTime()) || Number.isNaN(new Date(cycleEndMs).getTime())) {
    throw new RangeError('birth is outside the supported date range');
  }

  const period = (seqIdx: number, startN: number, endN: number): DashaPeriodBase => {
    const startMs = tick(startN);
    const endMs = tick(endN);
    return {
      lord: VIMSHOTTARI_SEQUENCE[seqIdx].lord,
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
      durationDays: (endMs - startMs) / DAY_MS,
      beforeBirth: endMs <= birthMs,
      containsBirth: startMs <= birthMs && birthMs < endMs,
    };
  };

  /**
   * Splits a parent of `parentTicks` ticks (always a multiple of 120) starting at
   * tick `parentStartN` into 9 children starting at sequence index `firstIdx`.
   * Child j lasts parentTicks * years_j / 120 ticks, an exact integer.
   */
  const subdivide = <T>(
    firstIdx: number,
    parentStartN: number,
    parentTicks: number,
    build: (seqIdx: number, startN: number, ticks: number) => T,
  ): T[] => {
    const children: T[] = [];
    let startN = parentStartN;
    for (let j = 0; j < SEQUENCE_LENGTH; j++) {
      const seqIdx = (firstIdx + j) % SEQUENCE_LENGTH;
      const ticks = (parentTicks * VIMSHOTTARI_SEQUENCE[seqIdx].years) / VIMSHOTTARI_TOTAL_YEARS;
      children.push(build(seqIdx, startN, ticks));
      startN += ticks;
    }
    return children;
  };

  const buildPratyantardasha = (seqIdx: number, startN: number, ticks: number): Pratyantardasha =>
    period(seqIdx, startN, startN + ticks);

  const buildAntardasha = (seqIdx: number, startN: number, ticks: number): Antardasha => {
    const ad: Antardasha = period(seqIdx, startN, startN + ticks);
    if (levels === 3) ad.pratyantardashas = subdivide(seqIdx, startN, ticks, buildPratyantardasha);
    return ad;
  };

  const buildMahadasha = (seqIdx: number, startN: number, ticks: number): Mahadasha => {
    const md: Mahadasha = { ...period(seqIdx, startN, startN + ticks), years: VIMSHOTTARI_SEQUENCE[seqIdx].years };
    if (levels >= 2) md.antardashas = subdivide(seqIdx, startN, ticks, buildAntardasha);
    return md;
  };

  const mahadashas = subdivide(lordIdx, 0, VIMSHOTTARI_TOTAL_YEARS * TICKS_PER_YEAR, buildMahadasha);

  const balanceYears = (1 - elapsed) * lordYears;
  const lord = VIMSHOTTARI_SEQUENCE[lordIdx].lord;

  return {
    method: 'vimshottari-moon-longitude',
    input: { moonLongitude: moon, birthUtc: birth.toISOString(), yearLength, levels },
    yearLengthDays,
    birthNakshatraIndex: nak,
    birthNakshatraLord: lord,
    elapsedFraction: elapsed,
    balanceAtBirth: { lord, years: balanceYears, days: balanceYears * yearLengthDays, ymd: toYmd(balanceYears) },
    nominalStart: new Date(nominalStartMs).toISOString(),
    end: new Date(cycleEndMs).toISOString(),
    mahadashas,
  };
}

function findRef(periods: readonly DashaPeriodBase[] | undefined, atMs: number): CurrentDashaRef | null {
  if (!periods) return null;
  for (let index = 0; index < periods.length; index++) {
    const p = periods[index];
    if (Date.parse(p.start) <= atMs && atMs < Date.parse(p.end)) {
      return { index, lord: p.lord, start: p.start, end: p.end };
    }
  }
  return null;
}

/**
 * The periods running at `at`, using half-open [start, end) intervals.
 * Returns null when `at` is before `nominalStart` or at/after `end`.
 * `antardasha` is null when the result has levels 1; `pratyantardasha` is null when levels < 3.
 * @throws RangeError if `at` is not a valid Date.
 */
export function findCurrentDasha(result: VimshottariResult, at: Date): CurrentDasha | null {
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) throw new RangeError('at must be a valid Date');
  const atMs = at.getTime();
  const mahadasha = findRef(result.mahadashas, atMs);
  if (!mahadasha) return null;
  const md = result.mahadashas[mahadasha.index];
  const antardasha = findRef(md.antardashas, atMs);
  const pratyantardasha = antardasha ? findRef(md.antardashas?.[antardasha.index].pratyantardashas, atMs) : null;
  return { mahadasha, antardasha, pratyantardasha };
}
