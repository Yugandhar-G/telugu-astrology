// Sunrise-based panchang with end times (A4), vara/kalams of the civil day, masa/samvatsara output.
//
// Reference values: tests/fixtures/swisseph-reference.json sections `sunrise` and `panchang`
// (Swiss Ephemeris 2.10.03 via pyswisseph, Moshier, Lahiri, upper limb + refraction sunrise;
// generator scripts/dev/gen_reference.py) and `masaSamvatsara` (Telugu names = the app's lists at
// the fixture index). Weekdays are civil-calendar facts (2026-12-09 is a Wednesday).
import { formatInTimeZone } from 'date-fns-tz';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { elementSegments, type ElementKind, type ElementSegment } from '@/lib/astro/elements';
import { GULIKA_SEGMENT, RAHU_SEGMENT, YAMAGANDA_SEGMENT } from '@/lib/astro/kalam';
import { sunriseSunset } from '@/lib/astro/sunrise';
import { formatWallClock } from '@/lib/utils/timezone';
import { calculatePanchang } from '@/lib/vedic-math';
import { PLACES, reference, type PanchangRow, type PanchangSegmentRow } from './reference';

// Sunrise/sunset: astronomy-engine vs SE upper-limb sunrise measured -1.6..-4.9 s (rise) and
// +1.7..+5.0 s (set), Tromso 2026-03-01 the largest (Sun's grazing path). 10 s bound = 2x.
const SUNRISE_TOLERANCE_S = 10;
// End times: measured max 5.5 s over the 6 place-days (Moon ~2" off SE, mostly Delta-T). 20 s is
// ~0.15' of elongation, far below the 1-minute display precision.
const END_TOLERANCE_S = 20;
const KINDS: ElementKind[] = ['tithi', 'nakshatra', 'yoga', 'karana'];
const DAY_MS = 86_400_000;

const placeOf = (row: { place: string; tz: string }) => ({ ...PLACES[row.place], timezone: row.tz });
const secondsBetween = (a: string | Date, b: string) => (new Date(a).getTime() - Date.parse(b)) / 1000;

/** 'h:mm a' -> minutes after local midnight. */
function minutesOfDay(clock: string): number {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(clock);
  if (!m) throw new Error(`not a clock time: ${clock}`);
  return (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3] === 'PM' ? 720 : 0);
}

function segmentsOf(p: ReturnType<typeof calculatePanchang>, kind: ElementKind): ElementSegment[] {
  return { tithi: p.tithiSegments, nakshatra: p.nakshatraSegments, yoga: p.yogaSegments, karana: p.karanaSegments }[kind];
}

function expectSegmentsMatch(actual: ElementSegment[], expected: PanchangSegmentRow[]) {
  expect(actual.map(s => s.index)).toEqual(expected.map(s => s.index));
  actual.forEach((s, i) => {
    expect(Math.abs(secondsBetween(s.endsAt, expected[i].endsAtUtc))).toBeLessThanOrEqual(END_TOLERANCE_S);
  });
}

describe('sunrise and sunset (A4)', () => {
  const withEvents = reference.sunrise.filter(r => r.rise_upperLimbRefraction && r.set_upperLimbRefraction);

  it('fixture has 7 days with events and 2 polar days without', () => {
    expect(withEvents).toHaveLength(7);
    expect(reference.sunrise.length - withEvents.length).toBe(2);
  });

  it.each(withEvents)('$place $date within 10 s of SE', row => {
    const { latitude, longitude } = PLACES[row.place];
    const sun = sunriseSunset(row.date, latitude, longitude, row.tz);
    expect(Math.abs(secondsBetween(sun.sunrise!, row.rise_upperLimbRefraction!.utc))).toBeLessThanOrEqual(SUNRISE_TOLERANCE_S);
    expect(Math.abs(secondsBetween(sun.sunset!, row.set_upperLimbRefraction!.utc))).toBeLessThanOrEqual(SUNRISE_TOLERANCE_S);
  });

  it.each(['2026-12-09', '2026-06-21'])('Tromso %s: no sunrise -> 06:00 fallback, no throw', date => {
    const row = reference.sunrise.find(r => r.place === 'tromso' && r.date === date)!;
    expect(row.rise_upperLimbRefraction).toBeNull();
    const p = calculatePanchang(date, placeOf(row));
    expect(p.sunriseFallback).toBe(true);
    expect(p.sunriseUtc).toBeNull();
    expect([p.sunrise, p.sunset]).toEqual(['--:--', '--:--']);
    for (const w of [p.rahuKalam, p.yamagandam, p.gulikaKalam, p.abhijitMuhurtham]) expect(w).toEqual({ start: '--:--', end: '--:--' });
    // Elements are read at 06:00 local (CET, +01:00 in December, CEST +02:00 in June).
    const sixAm = date === '2026-12-09' ? '2026-12-09T05:00:00.000Z' : '2026-06-21T04:00:00.000Z';
    for (const kind of KINDS) {
      const segs = segmentsOf(p, kind);
      expect(segs.length).toBeGreaterThan(0);
      expect(segs[0].index).toBe(elementSegments(kind, new Date(sixAm), new Date(Date.parse(sixAm) + DAY_MS), row.tz, date)[0].index);
      expect(Date.parse(segs[segs.length - 1].endsAt)).toBeGreaterThanOrEqual(Date.parse(sixAm) + DAY_MS);
    }
  });
});

describe('Hyderabad 2026-12-09 (A2, A3, A4)', () => {
  const row = reference.panchang.find(r => r.place === 'hyderabad' && r.date === '2026-12-09')!;
  const p = calculatePanchang('2026-12-09', placeOf(row));

  it('is read at sunrise 6:34 AM IST (SE 06:34:37) on a Wednesday', () => {
    expect(p.sunrise).toBe('6:34 AM');
    expect(Math.abs(secondsBetween(p.sunriseUtc!, row.sunriseUtc))).toBeLessThanOrEqual(SUNRISE_TOLERANCE_S);
    expect(Math.abs(secondsBetween(p.nextSunriseUtc!, row.nextSunriseUtc))).toBeLessThanOrEqual(SUNRISE_TOLERANCE_S);
    expect(p.sunriseFallback).toBe(false);
    expect(p.vara).toBe('Wednesday');
    expect(p.timezone).toBe('Asia/Kolkata');
  });

  it('yoga Dhriti until ~8:39 AM, then Shula (noon evaluation used to report Shula)', () => {
    expect(p.yoga).toBe('Dhriti');
    expect(p.yogaSegments).toHaveLength(2);
    expect(p.yogaSegments[0]).toMatchObject({ index: 7, name: 'Dhriti', endsAtLocal: '8:39 AM' });
    expect(Math.abs(secondsBetween(p.yogaSegments[0].endsAt, '2026-12-09T03:09:59.148Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);
    expect(p.yogaSegments[1]).toMatchObject({ index: 8, name: 'Shula', endsAtLocal: '9:24 AM, 10 Dec' });
    expect(Math.abs(secondsBetween(p.yogaSegments[1].endsAt, '2026-12-10T03:54:46.389Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);
  });

  it('tithi, nakshatra and karana with end times', () => {
    expect(p.tithi).toBe('Shukla Pratipada');
    expect(p.paksha).toBe('Shukla');
    expect(p.tithiSegments).toHaveLength(1); // vriddhi: Pratipada runs past the next sunrise
    expect(p.tithiSegments[0]).toMatchObject({ index: 0, endsAtLocal: '8:46 AM, 10 Dec' });
    expect(Math.abs(secondsBetween(p.tithiSegments[0].endsAt, '2026-12-10T03:16:32.753Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);

    expect(p.nakshatra).toBe('Jyeshtha');
    expect(p.nakshatraSegments.map(s => [s.index, s.name])).toEqual([[17, 'Jyeshtha'], [18, 'Mula']]);
    expect(Math.abs(secondsBetween(p.nakshatraSegments[0].endsAt, '2026-12-09T15:30:47.884Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);
    expect(Math.abs(secondsBetween(p.nakshatraSegments[1].endsAt, '2026-12-10T18:28:22.769Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);

    expect(p.karana).toBe('Kimstughna');
    expect(p.karanaSegments.map(s => [s.index, s.name])).toEqual([[0, 'Kimstughna'], [1, 'Bava']]);
    expect(Math.abs(secondsBetween(p.karanaSegments[0].endsAt, '2026-12-09T14:02:24.041Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);
    expect(Math.abs(secondsBetween(p.karanaSegments[1].endsAt, '2026-12-10T03:16:32.753Z'))).toBeLessThanOrEqual(END_TOLERANCE_S);
  });

  it('masa మార్గశిరం (the new moon 00:51 UTC is before sunrise), samvatsara పరాభవ', () => {
    expect(p.masa).toBe('మార్గశిరం');
    expect([p.masaIndex, p.isAdhika, p.isNija, p.kshayaMasa]).toEqual([8, false, false, null]);
    expect(p.samvatsara).toBe('పరాభవ');
    expect(p.samvatsaraIndex).toBe(39);
    expect(p.teluguMasa).toBe('వృశ్చిక మాసం'); // SE sidereal Sun at sunrise 232.72 deg = Vrischika
  });

  it('kalams and Abhijit come from this civil day\'s sunrise and sunset', () => {
    const sun = reference.sunrise.find(r => r.place === 'hyderabad' && r.date === '2026-12-09')!;
    const rise = Date.parse(sun.rise_upperLimbRefraction!.utc);
    const set = Date.parse(sun.set_upperLimbRefraction!.utc);
    const at = (fraction: number) => minutesOfDay(formatInTimeZone(new Date(rise + fraction * (set - rise)), 'Asia/Kolkata', 'h:mm a'));
    const near = (clock: string, fraction: number) => expect(Math.abs(minutesOfDay(clock) - at(fraction))).toBeLessThanOrEqual(1);
    const wednesday = 3;
    for (const [w, seg] of [[p.rahuKalam, RAHU_SEGMENT[wednesday]], [p.yamagandam, YAMAGANDA_SEGMENT[wednesday]], [p.gulikaKalam, GULIKA_SEGMENT[wednesday]]] as const) {
      near(w.start, seg / 8);
      near(w.end, (seg + 1) / 8);
    }
    // Abhijit: 8th of 15 daytime muhurtas. From the SE times: 11:45:59.97-12:30:28.9 IST. The old
    // midday +-24 min rule gave 11:44 AM-12:32 PM.
    near(p.abhijitMuhurtham.start, 7 / 15);
    near(p.abhijitMuhurtham.end, 8 / 15);
    expect(p.abhijitMuhurtham.end).toBe('12:30 PM');
  });
});

describe('all fixture place-days: element indices and end times (A4)', () => {
  it('covers 6 place-days with kshaya tithi and vriddhi tithi', () => {
    expect(reference.panchang).toHaveLength(6);
    expect(reference.panchang.find(r => r.date === '2026-03-19')!.tithi).toHaveLength(3);
    expect(reference.panchang.find(r => r.date === '2026-12-09')!.tithi).toHaveLength(1);
  });

  it.each(reference.panchang)('$place $date (calculatePanchang, own sunrise)', (row: PanchangRow) => {
    const p = calculatePanchang(row.date, placeOf(row));
    for (const kind of KINDS) expectSegmentsMatch(segmentsOf(p, kind), row[kind]);
    expect(p.tithi).toBe(p.tithiSegments[0].name);
    expect(p.paksha).toBe(row.tithi[0].index < 15 ? 'Shukla' : 'Krishna');
  });

  it.each(reference.panchang)('$place $date (SE sunrise as reference instant)', (row: PanchangRow) => {
    for (const kind of KINDS) {
      expectSegmentsMatch(elementSegments(kind, new Date(row.sunriseUtc), new Date(row.nextSunriseUtc), row.tz, row.date), row[kind]);
    }
  });

  // endsAtLocal against the fixture's own local wall time. Only ends whose SE seconds are 10-49
  // are compared as strings, so the model difference (max 5.5 s) cannot flip the minute.
  it.each(reference.panchang)('$place $date endsAtLocal uses the zone offset in force', (row: PanchangRow) => {
    const p = calculatePanchang(row.date, placeOf(row));
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let compared = 0;
    for (const kind of KINDS) {
      segmentsOf(p, kind).forEach((s, i) => {
        const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(row[kind][i].endsAtLocal)!;
        if (Number(m[6]) < 10 || Number(m[6]) >= 50) return;
        const h = Number(m[4]);
        let expected = `${h % 12 || 12}:${m[5]} ${h < 12 ? 'AM' : 'PM'}`;
        if (`${m[1]}-${m[2]}-${m[3]}` !== row.date) expected += `, ${Number(m[3])} ${months[Number(m[2]) - 1]}`;
        expect(s.endsAtLocal).toBe(expected);
        compared++;
      });
    }
    expect(compared).toBeGreaterThan(0);
  });
});

describe('civil day, vara and DST (A4, R-A4-3)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('New York 2024-03-10 (spring forward): EST sunrise, EDT kalams and ends', () => {
    const row = reference.panchang.find(r => r.place === 'newyork')!;
    const p = calculatePanchang('2024-03-10', placeOf(row));
    expect(p.vara).toBe('Sunday');
    expect(p.timezone).toBe('America/New_York');
    // SE sunrise 2024-03-10 local per fixture `sunriseLocal`.
    expect(row.sunriseLocal.startsWith('2024-03-10 07:')).toBe(true);
    expect(p.sunrise).toBe(formatInTimeZone(new Date(row.sunriseUtc), 'America/New_York', 'h:mm a'));
    expect(p.sunset).toBe(formatInTimeZone(new Date(reference.sunrise.find(r => r.place === 'newyork')!.set_upperLimbRefraction!.utc), 'America/New_York', 'h:mm a'));
  });

  it('does not depend on the server clock (old code used the "now" offset)', () => {
    const place = { ...PLACES.newyork, timezone: 'America/New_York' };
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z')); // server "now" in EST
    const inWinter = calculatePanchang('2026-07-15', place);
    vi.setSystemTime(new Date('2026-07-15T12:00:00Z')); // server "now" in EDT
    const inSummer = calculatePanchang('2026-07-15', place);
    expect(inWinter).toEqual(inSummer);
    expect(inSummer.vara).toBe('Wednesday');
  });

  it('vara is the weekday of the civil date even where the date line is near', () => {
    // Kiritimati (UTC+14) and Pago Pago (UTC-11) on the same civil date: same weekday.
    const kiritimati = calculatePanchang('2026-12-09', { latitude: 1.87, longitude: -157.4, timezone: 'Pacific/Kiritimati' });
    const pagoPago = calculatePanchang('2026-12-09', { latitude: -14.28, longitude: -170.7, timezone: 'Pacific/Pago_Pago' });
    expect([kiritimati.vara, pagoPago.vara]).toEqual(['Wednesday', 'Wednesday']);
  });
});

describe('masa and samvatsara in the response (A2, A3)', () => {
  const HYD = { ...PLACES.hyderabad, timezone: 'Asia/Kolkata' };

  it.each([
    ['2026-03-18', 'ఫాల్గుణం', 'విశ్వావసు', 11, 38],
    ['2026-03-19', 'చైత్రం', 'పరాభవ', 0, 39],
  ] as const)('%s: %s / %s', (date, masa, samvatsara, masaIndex, samvatsaraIndex) => {
    const p = calculatePanchang(date, HYD);
    expect([p.masa, p.samvatsara, p.masaIndex, p.samvatsaraIndex]).toEqual([masa, samvatsara, masaIndex, samvatsaraIndex]);
  });

  it('adhika Jyeshtha 2026 and nija Jyeshtha', () => {
    const adhika = calculatePanchang('2026-05-17', HYD);
    expect([adhika.masa, adhika.isAdhika, adhika.isNija]).toEqual(['అధిక జ్యేష్ఠం', true, false]);
    const nija = calculatePanchang('2026-06-15', HYD);
    expect([nija.masa, nija.isAdhika, nija.isNija]).toEqual(['నిజ జ్యేష్ఠం', false, true]);
  });

  it('adhika Shravana 2023', () => {
    const p = calculatePanchang('2023-07-18', HYD);
    expect([p.masa, p.isAdhika, p.samvatsara]).toEqual(['అధిక శ్రావణం', true, 'శోభకృత్']);
  });

  it('kshaya month 1983-01 (new moon 1983-01-14T05:07:46Z, SE kshayaMonths)', () => {
    const p = calculatePanchang('1983-01-20', HYD);
    expect([p.masa, p.masaIndex, p.isAdhika, p.kshayaMasa]).toEqual(['పుష్యం-మాఘం (క్షయ)', 9, false, 'మాఘం']);
  });
});

describe('formatWallClock', () => {
  it.each([
    ['2026-12-09T01:04:37.483Z', 'Asia/Kolkata'],
    ['2024-03-10T11:14:59.999Z', 'America/New_York'],
    ['2024-03-10T06:59:00.000Z', 'America/New_York'],
    ['2005-10-30T00:30:00.000Z', 'Europe/London'],
    ['2026-12-09T00:15:00.000Z', 'Asia/Kathmandu'],
  ])('%s in %s equals date-fns h:mm a', (iso, tz) => {
    expect(formatWallClock(new Date(iso), tz)).toBe(formatInTimeZone(new Date(iso), tz, 'h:mm a'));
  });

  it('unknown zone names fall back to Asia/Kolkata instead of throwing (old formatTime catch)', () => {
    const iso = '2026-12-09T01:04:37.483Z';
    expect(formatWallClock(new Date(iso), 'Not/AZone')).toBe('6:34 AM');
    const p = calculatePanchang('2026-12-09', { ...PLACES.hyderabad, timezone: 'Not/AZone' });
    expect(p.sunrise).toBe('6:34 AM');
    expect(p.yoga).toBe('Dhriti');
  });

  it('appends the civil date on request and accepts fixed offsets', () => {
    expect(formatWallClock(new Date('2026-12-10T03:16:32.753Z'), 'Asia/Kolkata', true)).toBe('8:46 AM, 10 Dec');
    expect(formatWallClock(new Date('2026-12-10T03:16:32.753Z'), '+05:30')).toBe('8:46 AM');
    expect(formatWallClock(new Date('2026-12-09T18:30:00Z'), 'IST')).toBe('12:00 AM');
  });
});
