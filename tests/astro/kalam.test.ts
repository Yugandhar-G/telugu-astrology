import * as Astronomy from 'astronomy-engine';
import { formatInTimeZone } from 'date-fns-tz';
import { describe, expect, it } from 'vitest';
import { GULIKA_SEGMENT, kalamWindow, RAHU_SEGMENT, YAMAGANDA_SEGMENT } from '@/lib/astro/kalam';
import { calculatePanchang } from '@/lib/vedic-math';
import { reference } from './reference';

const HYDERABAD = { latitude: 17.385, longitude: 78.4867, timezone: 'Asia/Kolkata' };

describe('kalam tables (A5)', () => {
  it('uses the traditional eighth-of-day parts, Sunday first', () => {
    // Rahu: Sun 8th, Mon 2nd, Tue 7th, Wed 5th, Thu 6th, Fri 4th, Sat 3rd part (0-based below).
    expect(RAHU_SEGMENT).toEqual([7, 1, 6, 4, 5, 3, 2]);
    // Yamagandam: Sun 5th, Mon 4th, Tue 3rd, Wed 2nd, Thu 1st, Fri 7th, Sat 6th.
    expect(YAMAGANDA_SEGMENT).toEqual([4, 3, 2, 1, 0, 6, 5]);
    // Gulika: Sun 7th, Mon 6th, ..., Fri 2nd, Sat 1st (the old table swapped Fri and Sat).
    expect(GULIKA_SEGMENT).toEqual([6, 5, 4, 3, 2, 1, 0]);
  });

  it('kalamWindow returns sunrise + k/8 of the daytime', () => {
    // Hyderabad 2026-12-09 SE upper-limb sunrise/sunset (fixture `sunrise` row).
    const row = reference.sunrise.find(r => r.place === 'hyderabad' && r.date === '2026-12-09')!;
    const rise = new Date(row.rise_upperLimbRefraction!.utc);
    const set = new Date(row.set_upperLimbRefraction!.utc);
    const eighth = (set.getTime() - rise.getTime()) / 8;
    for (let k = 0; k < 8; k++) {
      const w = kalamWindow(rise, set, k);
      expect(Math.abs(w.start.getTime() - (rise.getTime() + k * eighth))).toBeLessThan(1000);
      expect(Math.abs(w.end.getTime() - (rise.getTime() + (k + 1) * eighth))).toBeLessThan(1000);
    }
    expect(() => kalamWindow(rise, set, 8)).toThrow(RangeError);
  });

  // End to end: calculatePanchang at local noon. Sunrise/sunset recomputed here with the same
  // astronomy-engine search the app uses; what is under test is which eighth is chosen.
  function expectedWindow(ymd: string, segment: number) {
    const observer = new Astronomy.Observer(HYDERABAD.latitude, HYDERABAD.longitude, 0);
    const midnight = new Date(`${ymd}T00:00:00+05:30`);
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, midnight, 1)!.date;
    const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, midnight, 1)!.date;
    const eighth = (set.getTime() - rise.getTime()) / 8;
    const fmt = (ms: number) => formatInTimeZone(new Date(ms), 'Asia/Kolkata', 'h:mm a');
    return { start: fmt(rise.getTime() + segment * eighth), end: fmt(rise.getTime() + (segment + 1) * eighth) };
  }

  it('Friday 2026-12-11 Hyderabad: gulika is the 2nd part (segment 1)', () => {
    const p = calculatePanchang(new Date('2026-12-11T06:30:00Z'), HYDERABAD);
    expect(p.vara).toBe('Friday');
    expect(p.gulikaKalam).toEqual(expectedWindow('2026-12-11', 1));
    expect(p.rahuKalam).toEqual(expectedWindow('2026-12-11', 3));
    expect(p.yamagandam).toEqual(expectedWindow('2026-12-11', 6));
  });

  it('Saturday 2026-12-12 Hyderabad: gulika is the 1st part (segment 0)', () => {
    const p = calculatePanchang(new Date('2026-12-12T06:30:00Z'), HYDERABAD);
    expect(p.vara).toBe('Saturday');
    expect(p.gulikaKalam).toEqual(expectedWindow('2026-12-12', 0));
    expect(p.gulikaKalam.start).toBe(p.sunrise);
  });
});
