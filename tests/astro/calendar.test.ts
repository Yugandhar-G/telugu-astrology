// Amanta masa, adhika/nija/kshaya and Ugadi samvatsara (A2, A3).
//
// Reference values: tests/fixtures/swisseph-reference.json sections `masaSamvatsara`, `newMoons`,
// `kshayaMonths` and `adhikaChaitraYears1900to2100` (Swiss Ephemeris 2.10.03 via pyswisseph,
// Moshier, Lahiri; rules in meta.masa; generator scripts/dev/gen_reference.py). Telugu strings are
// the app's existing name lists (MASAS_TE / SAMVATSARAS_TE) at the fixture's index.
import { describe, expect, it } from 'vitest';
import {
  lunarDateOf,
  lunarMonthStartingAt,
  masaDisplayTe,
  masaName,
  monthFirstCivilDay,
  newMoonAfter,
  nextNewMoon,
  samvatsaraIndexOf,
  samvatsaraNameTe,
  ugadiOf,
  type LunarMonth,
} from '@/lib/astro/calendar';
import { PLACES, reference } from './reference';

const HYDERABAD = { ...PLACES.hyderabad, timezone: 'Asia/Kolkata' };
const DAY_MS = 86_400_000;

// New moon instants: astronomy-engine vs Swiss Ephemeris (Moshier). Measured max 11.2 s over the 54
// rows (2026-10-10). Cause: Delta-T (astronomy-engine 75.3 s vs SE 68.8 s in 2026, see the
// `positions` rows) puts the Moon ~2-4" ahead, and the Sun-Moon elongation changes by only
// ~0.5"/s. A new moon is the end of Amavasya, so it gets the same 20 s bound as the tithi end
// times in panchang.test.ts (20 s ~ 10" of elongation, far below the 1-minute display precision).
const NEW_MOON_TOLERANCE_S = 20;

function monthNear(utc: string): LunarMonth {
  return lunarMonthStartingAt(newMoonAfter(new Date(Date.parse(utc) - 5 * DAY_MS)));
}

describe('new moons and month naming (A3)', () => {
  it.each(reference.newMoons)('month starting $startNewMoonUtc', row => {
    const month = monthNear(row.startNewMoonUtc);
    const errS = (month.startNewMoon.getTime() - Date.parse(row.startNewMoonUtc)) / 1000;
    expect(Math.abs(errS)).toBeLessThanOrEqual(NEW_MOON_TOLERANCE_S);
    expect(Math.abs(month.endNewMoon.getTime() - Date.parse(row.nextNewMoonUtc)) / 1000).toBeLessThanOrEqual(NEW_MOON_TOLERANCE_S);
    expect(month.sunSignAtStart).toBe(row.sunSignAtStart);
    expect(month.sunSignAtEnd).toBe(row.sunSignAtEnd);
    expect(month.masaIndex).toBe(row.masaIndex);
    expect(masaName(month.masaIndex)).toBe(row.masa);
    expect(month.isAdhika).toBe(row.isAdhika);
    expect(month.kshayaMasaIndex).toBeNull();
    expect(monthFirstCivilDay(month.startNewMoon, HYDERABAD)).toBe(row.firstCivilDayHyderabad);
  });

  it('includes adhika Shravana 2023 and adhika Jyeshtha 2026', () => {
    const adhika = reference.newMoons.filter(r => r.isAdhika).map(r => [r.startNewMoonUtc.slice(0, 7), r.masa]);
    expect(adhika).toEqual([['2023-07', 'Shravana'], ['2026-05', 'Jyeshtha']]);
    expect(monthNear('2023-07-17T18:31:52.625Z').isAdhika).toBe(true);
    expect(monthNear('2026-05-16T20:01:03.865Z').isAdhika).toBe(true);
  });
});

describe('kshaya months (A3)', () => {
  it('1983-01-14: Pausha absorbs Magha (two sankrantis)', () => {
    const m = monthNear('1983-01-14T05:07:46.469Z');
    expect(m.sunSignAtStart).toBe(8);
    expect(m.sunSignAtEnd).toBe(10);
    expect(m.isAdhika).toBe(false);
    expect(m.masaIndex).toBe(9);
    expect(masaName(m.kshayaMasaIndex!)).toBe('Magha');
    expect(masaDisplayTe({ ...m, isNija: false })).toBe('పుష్యం-మాఘం (క్షయ)');
  });

  it('1963-11-16: Kartika absorbs Margashira', () => {
    const m = monthNear('1963-11-16T06:50:17.584Z');
    expect([m.sunSignAtStart, m.sunSignAtEnd, m.masaIndex]).toEqual([6, 8, 7]);
    expect(masaName(m.kshayaMasaIndex!)).toBe('Margashira');
  });

  it('finds exactly the fixture kshaya months between 1960 and 1990', () => {
    const found: LunarMonth[] = [];
    let nm = newMoonAfter(new Date('1960-01-01T00:00:00Z'));
    while (nm.getTime() < Date.parse('1990-01-01T00:00:00Z')) {
      const month = lunarMonthStartingAt(nm);
      if (month.kshayaMasaIndex !== null) found.push(month);
      nm = month.endNewMoon;
    }
    expect(found).toHaveLength(reference.kshayaMonths.length);
    found.forEach((month, i) => {
      const row = reference.kshayaMonths[i];
      expect(Math.abs(month.startNewMoon.getTime() - Date.parse(row.startNewMoonUtc)) / 1000).toBeLessThanOrEqual(NEW_MOON_TOLERANCE_S);
      expect([month.sunSignAtStart, month.sunSignAtEnd]).toEqual([row.sunSignAtStart, row.sunSignAtEnd]);
    });
  });
});

describe('civil-day masa and samvatsara at Hyderabad (A2, A3)', () => {
  it('has the 18 fixture rows', () => {
    expect(reference.masaSamvatsara).toHaveLength(18);
  });

  it.each(reference.masaSamvatsara)('$date: $masa adhika=$isAdhika, $samvatsara', row => {
    const d = lunarDateOf(row.date, HYDERABAD);
    expect(d.masaIndex).toBe(row.masaIndex);
    expect(masaName(d.masaIndex)).toBe(row.masa);
    expect(d.isAdhika).toBe(row.isAdhika);
    expect(d.monthFirstCivilDay).toBe(row.monthFirstCivilDay);
    expect(Math.abs(d.month.startNewMoon.getTime() - Date.parse(row.monthStartNewMoonUtc)) / 1000).toBeLessThanOrEqual(NEW_MOON_TOLERANCE_S);
    expect(d.lunarYear).toBe(row.lunarYear);
    expect(d.ugadi).toBe(row.ugadiOfLunarYear);
    expect(d.samvatsaraIndex).toBe(row.samvatsaraIndex);
  });

  // [date, Telugu masa display, Telugu samvatsara, isNija]; masa/samvatsara per fixture row.
  it.each([
    ['2026-12-09', 'మార్గశిరం', 'పరాభవ', false],
    ['2026-03-18', 'ఫాల్గుణం', 'విశ్వావసు', false],
    ['2026-03-19', 'చైత్రం', 'పరాభవ', false], // Ugadi 2026
    ['2026-05-16', 'వైశాఖం', 'పరాభవ', false],
    ['2026-05-17', 'అధిక జ్యేష్ఠం', 'పరాభవ', false],
    ['2026-06-15', 'నిజ జ్యేష్ఠం', 'పరాభవ', true],
    ['2026-06-16', 'నిజ జ్యేష్ఠం', 'పరాభవ', true],
    ['2023-07-17', 'ఆషాఢం', 'శోభకృత్', false],
    ['2023-07-18', 'అధిక శ్రావణం', 'శోభకృత్', false],
    ['2023-08-16', 'అధిక శ్రావణం', 'శోభకృత్', false],
    ['2023-08-17', 'నిజ శ్రావణం', 'శోభకృత్', true],
    ['2025-03-29', 'ఫాల్గుణం', 'క్రోధి', false],
    ['2025-03-30', 'చైత్రం', 'విశ్వావసు', false],
    ['2024-04-09', 'చైత్రం', 'క్రోధి', false],
    ['2023-03-22', 'చైత్రం', 'శోభకృత్', false],
    ['2023-03-21', 'ఫాల్గుణం', 'శుభకృత్', false],
  ] as const)('%s -> %s / %s', (date, masa, samvatsara, isNija) => {
    const d = lunarDateOf(date, HYDERABAD);
    expect(masaDisplayTe(d)).toBe(masa);
    expect(samvatsaraNameTe(d.samvatsaraIndex)).toBe(samvatsara);
    expect(d.isNija).toBe(isNija);
  });

  it('samvatsara index: Prabhava = 1987, cycle of 60', () => {
    expect(samvatsaraIndexOf(1987)).toBe(0);
    expect(samvatsaraIndexOf(2026)).toBe(39);
    expect(samvatsaraIndexOf(1986)).toBe(59);
    expect(samvatsaraIndexOf(2047)).toBe(0);
  });
});

describe('adhika Chaitra and Ugadi (A2)', () => {
  // Gregorian years whose first Chaitra is adhika: walk the months from 20 Feb to the nija Chaitra.
  function hasAdhikaChaitra(year: number): boolean {
    let nm = newMoonAfter(new Date(Date.UTC(year, 1, 20)));
    for (let i = 0; i < 6; i++) {
      const month = lunarMonthStartingAt(nm);
      if (month.masaIndex === 0) return month.isAdhika;
      nm = nextNewMoon(nm);
    }
    throw new Error(`no Chaitra in ${year}`);
  }

  it('adhika Chaitra years 1900-2100 equal the fixture list', () => {
    const years: number[] = [];
    for (let y = 1900; y <= 2100; y++) if (hasAdhikaChaitra(y)) years.push(y);
    expect(years).toEqual(reference.adhikaChaitraYears1900to2100);
  });

  it('2029: Ugadi is the first day of nija Chaitra, after the adhika Chaitra', () => {
    const adhika = lunarMonthStartingAt(newMoonAfter(new Date(Date.UTC(2029, 1, 20))));
    // The first new moon after 20 Feb 2029 might still be Phalguna; step to the first Chaitra.
    const firstChaitra = adhika.masaIndex === 0 ? adhika : lunarMonthStartingAt(adhika.endNewMoon);
    expect(firstChaitra.masaIndex).toBe(0);
    expect(firstChaitra.isAdhika).toBe(true);
    const nija = lunarMonthStartingAt(firstChaitra.endNewMoon);
    expect([nija.masaIndex, nija.isAdhika]).toEqual([0, false]);

    const adhikaStart = monthFirstCivilDay(firstChaitra.startNewMoon, HYDERABAD);
    const ugadi = ugadiOf(2029, HYDERABAD);
    expect(ugadi).toBe(monthFirstCivilDay(nija.startNewMoon, HYDERABAD));
    expect(ugadi > adhikaStart).toBe(true);

    // A day in the adhika Chaitra still belongs to lunar year 2028; Ugadi starts 2029.
    const inAdhika = lunarDateOf(adhikaStart, HYDERABAD);
    expect([inAdhika.masaIndex, inAdhika.isAdhika, inAdhika.lunarYear]).toEqual([0, true, 2028]);
    const onUgadi = lunarDateOf(ugadi, HYDERABAD);
    expect([onUgadi.masaIndex, onUgadi.isAdhika, onUgadi.isNija, onUgadi.lunarYear]).toEqual([0, false, true, 2029]);
    expect(masaDisplayTe(onUgadi)).toBe('నిజ చైత్రం');
  });
});
