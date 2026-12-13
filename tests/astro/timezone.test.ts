import { describe, expect, it, vi } from 'vitest';
import {
  localDateString,
  localMidnightUtc,
  localWallTimeToUtc,
  resolveTimezoneOffset,
  utcOffsetMinutes,
} from '@/lib/utils/timezone';
import { fetchKundali, fetchMatchmaking } from '@/lib/vedastro/api';
import { calculateKundali, calculateMatchmaking } from '@/lib/vedic-math';

// Pass-through spy so the matchmaking test can see which UTC instant each person was converted to.
vi.mock('@/lib/vedic-math', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/vedic-math')>();
  return { ...actual, calculateKundali: vi.fn(actual.calculateKundali) };
});
import { reference, type DstRow } from './reference';

// Expected UTC instants: Python zoneinfo (tzdata 2026f) with fold=0, from the `dst` section of
// tests/fixtures/swisseph-reference.json (scripts/dev/gen_reference.py section_dst).
// Policy: gap -> pre-transition offset, overlap -> earlier occurrence.

function fieldsOf(local: string) {
  const [d, t] = local.split('T');
  const [year, month, day] = d.split('-').map(Number);
  const [hour, minute] = t.split(':').map(Number);
  return { year, month, day, hour, minute };
}

const GAPS = [
  'America/New_York 2024-03-10T02:30',
  'Europe/London 2024-03-31T01:30',
  'Australia/Adelaide 2026-10-04T02:30',
];
const OVERLAPS = [
  'America/New_York 2020-11-01T01:30',
  'Europe/London 2005-10-30T01:30',
  'Australia/Adelaide 2026-04-05T02:30',
];
const expectedKind = (r: DstRow) => {
  const key = `${r.tz} ${r.local}`;
  if (GAPS.includes(key)) return 'gap';
  if (OVERLAPS.includes(key)) return 'overlap';
  return 'normal';
};

describe('localWallTimeToUtc (A8)', () => {
  it('covers all 17 reference rows', () => {
    expect(reference.dst).toHaveLength(17);
  });

  it.each(reference.dst.map(r => [`${r.tz} ${r.local}`, r] as const))('%s', (_key, row) => {
    const res = localWallTimeToUtc(fieldsOf(row.local), row.tz);
    expect(res.utc.toISOString()).toBe(new Date(row.expectedUtc).toISOString());
    expect(res.kind).toBe(expectedKind(row));
  });

  it('named DST cases from the spec', () => {
    const utc = (tz: string, local: string) => localWallTimeToUtc(fieldsOf(local), tz).utc.toISOString();
    // zoneinfo fold=0 values, copied from the fixture rows above.
    expect(utc('America/New_York', '2024-03-10T02:30')).toBe('2024-03-10T07:30:00.000Z');
    expect(utc('Europe/London', '2005-10-30T01:30')).toBe('2005-10-30T00:30:00.000Z');
    expect(utc('America/New_York', '2020-03-08T04:00')).toBe('2020-03-08T08:00:00.000Z');
    expect(utc('America/New_York', '2020-11-01T03:00')).toBe('2020-11-01T08:00:00.000Z');
    expect(utc('Asia/Kolkata', '2026-12-09T00:00')).toBe('2026-12-08T18:30:00.000Z');
  });

  it('honours seconds', () => {
    const r = localWallTimeToUtc({ year: 2026, month: 12, day: 9, hour: 6, minute: 34, second: 37 }, 'Asia/Kolkata');
    expect(r.utc.toISOString()).toBe('2026-12-09T01:04:37.000Z');
  });

  it('treats fixed offsets and abbreviations as fixed (kind normal)', () => {
    const at = { year: 2024, month: 3, day: 10, hour: 2, minute: 30 };
    expect(localWallTimeToUtc(at, '+05:30')).toEqual({ utc: new Date('2024-03-09T21:00:00Z'), kind: 'normal' });
    expect(localWallTimeToUtc(at, '-5')).toEqual({ utc: new Date('2024-03-10T07:30:00Z'), kind: 'normal' });
    expect(localWallTimeToUtc(at, 'EST')).toEqual({ utc: new Date('2024-03-10T07:30:00Z'), kind: 'normal' });
    expect(localWallTimeToUtc(at, 'UTC')).toEqual({ utc: new Date('2024-03-10T02:30:00Z'), kind: 'normal' });
  });

  it('falls back to Asia/Kolkata for an unknown or missing zone', () => {
    const at = { year: 2026, month: 12, day: 9, hour: 0, minute: 0 };
    expect(localWallTimeToUtc(at, 'Not/AZone').utc.toISOString()).toBe('2026-12-08T18:30:00.000Z');
    expect(localWallTimeToUtc(at, undefined).utc.toISOString()).toBe('2026-12-08T18:30:00.000Z');
    expect(localWallTimeToUtc(at, 'constructor').utc.toISOString()).toBe('2026-12-08T18:30:00.000Z');
  });
});

describe('offset, midnight and civil date helpers', () => {
  it('utcOffsetMinutes reads the offset of a real instant (fixture fold offsets)', () => {
    // NY 2020-11-01: 05:30Z is 01:30 EDT (fold0 offset -240), 06:30Z is 01:30 EST (fold1 -300).
    const row = reference.dst.find(r => r.tz === 'America/New_York' && r.local === '2020-11-01T01:30')!;
    expect(utcOffsetMinutes('America/New_York', new Date(row.fold0Utc))).toBe(-240);
    expect(utcOffsetMinutes('America/New_York', new Date(row.fold1Utc))).toBe(-300);
    const kathmandu = reference.dst.find(r => r.tz === 'Asia/Kathmandu')!;
    expect(utcOffsetMinutes('Asia/Kathmandu', new Date(kathmandu.fold0Utc))).toBe(kathmandu.fold0OffsetMinutes);
    const kolkata1943 = reference.dst.find(r => r.tz === 'Asia/Kolkata' && r.local === '1943-06-15T12:00')!;
    expect(utcOffsetMinutes('Asia/Kolkata', new Date(kolkata1943.fold0Utc))).toBe(kolkata1943.fold0OffsetMinutes);
  });

  it('localMidnightUtc matches the fixture local midnights', () => {
    // `sunrise` section: localMidnightUtc from zoneinfo, serialised through a Julian Day float,
    // so it can read 21:59:59.999 for 22:00:00.000; compare within 1 ms.
    for (const row of reference.sunrise) {
      const diff = localMidnightUtc(row.date, row.tz).getTime() - new Date(row.localMidnightUtc).getTime();
      expect(Math.abs(diff)).toBeLessThanOrEqual(1);
    }
  });

  it('localDateString gives the civil date in the zone', () => {
    expect(localDateString(new Date('2026-12-08T18:30:00Z'), 'Asia/Kolkata')).toBe('2026-12-09');
    expect(localDateString(new Date('2026-12-08T18:29:59Z'), 'Asia/Kolkata')).toBe('2026-12-08');
    expect(localDateString(new Date('2020-11-01T04:30:00Z'), 'America/New_York')).toBe('2020-11-01');
    expect(localDateString(new Date('2020-11-01T03:59:59Z'), 'America/New_York')).toBe('2020-10-31');
  });

  it('resolveTimezoneOffset keeps its behaviour for real instants', () => {
    expect(resolveTimezoneOffset('America/New_York', new Date('2020-07-01T12:00:00Z'))).toBe(-4);
    expect(resolveTimezoneOffset('America/New_York', new Date('2020-12-01T12:00:00Z'))).toBe(-5);
    expect(resolveTimezoneOffset('+05:45')).toBe(5.75);
    expect(resolveTimezoneOffset('IST')).toBe(5.5);
    expect(resolveTimezoneOffset(undefined)).toBe(5.5);
    expect(resolveTimezoneOffset('Not/AZone')).toBe(5.5);
  });
});

describe('api.ts uses the DST-correct conversion (R-A8-2)', () => {
  const NYC = { latitude: 40.7128, longitude: -74.006 };
  const sunOf = (planets: { name?: string; longitude?: number }[] | undefined) =>
    planets?.find(p => p.name === 'Sun')?.longitude;

  it('fetchKundali NY 2020-03-08 04:00 is computed at 2020-03-08T08:00:00Z', async () => {
    const res = await fetchKundali({ name: 'Synthetic', birthDate: '2020-03-08', birthTime: '04:00', ...NYC });
    const expected = calculateKundali(new Date('2020-03-08T08:00:00Z'), { ...NYC, timezone: 'America/New_York' });
    const wrong = calculateKundali(new Date('2020-03-08T09:00:00Z'), { ...NYC, timezone: 'America/New_York' });
    expect(sunOf(res.planets)).toBeTypeOf('number');
    expect(sunOf(res.planets)).toBe(sunOf(expected.planets));
    expect(sunOf(res.planets)).not.toBe(sunOf(wrong.planets));
  });

  it('fetchMatchmaking converts each person with the DST-correct offset (spring gap side and autumn)', async () => {
    // Person 1: NY 2020-03-08 04:00 EDT = 08:00Z (an IST or EST reading would be 22:30Z / 09:00Z).
    // Person 2: NY 2020-11-01 03:00 EST = 08:00Z (an EDT reading would be 07:00Z). Expected instants
    // are the fixture's zoneinfo rows used above, not values from the code under test.
    const spy = vi.mocked(calculateKundali);
    spy.mockClear();
    const res = await fetchMatchmaking({
      person1: { name: 'Synthetic', birthDate: '2020-03-08', birthTime: '04:00', ...NYC },
      person2: { name: 'Synthetic 2', birthDate: '2020-11-01', birthTime: '03:00', ...NYC },
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls.map(([d]) => d.toISOString())).toEqual(['2020-03-08T08:00:00.000Z', '2020-11-01T08:00:00.000Z']);
    expect(spy.mock.calls.map(([, loc]) => loc.timezone)).toEqual(['America/New_York', 'America/New_York']);

    const moonAt = (iso: string) =>
      calculateKundali(new Date(iso), { ...NYC, timezone: 'America/New_York' }).planets.find(p => p.name === 'Moon')!.longitude;
    const expected = calculateMatchmaking(moonAt('2020-03-08T08:00:00Z'), moonAt('2020-11-01T08:00:00Z'));
    expect(res.gunaScore).toBe(expected.totalScore);
  });
});
