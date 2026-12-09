import { describe, expect, it } from 'vitest';
import { DASHA_YEAR_LENGTHS } from '@/lib/dasha';
import { dashaLevelsSchema, dashaRequestSchema, dashaYearLengthSchema } from './dasha';
import { kundaliRequestSchema } from './schemas';

// Synthetic birth data (Delhi coordinates).
const birth = { name: 'Synthetic Name', birthDate: '1979-08-23', birthTime: '23:53', latitude: 28.6667, longitude: 77.2167 };

describe('dasha validation schemas', () => {
  it('year-length enum matches the module keys exactly', () => {
    expect([...dashaYearLengthSchema.options].sort()).toEqual(Object.keys(DASHA_YEAR_LENGTHS).sort());
  });

  it('levels accept 1, 2, 3 only (numbers, not strings)', () => {
    for (const ok of [1, 2, 3]) expect(dashaLevelsSchema.safeParse(ok).success).toBe(true);
    for (const bad of [0, 4, 2.5, '2', null]) expect(dashaLevelsSchema.safeParse(bad).success).toBe(false);
  });

  it('dashaRequestSchema defaults to julian / 2 and strips unknown keys', () => {
    const parsed = dashaRequestSchema.parse({ moonLongitude: 1, birthUtc: '2000-01-01T00:00:00Z', extra: 'x' });
    expect(parsed).toEqual({ moonLongitude: 1, birthUtc: '2000-01-01T00:00:00Z', yearLength: 'julian', levels: 2 });
  });

  it('dashaRequestSchema accepts an offset and rejects a date without time', () => {
    expect(dashaRequestSchema.safeParse({ moonLongitude: 1, birthUtc: '1979-08-23T23:53:18+05:30' }).success).toBe(true);
    expect(dashaRequestSchema.safeParse({ moonLongitude: 1, birthUtc: '1979-08-23' }).success).toBe(false);
  });

  it('dashaRequestSchema rejects non-finite / non-number longitudes', () => {
    for (const moonLongitude of ['x', Infinity, NaN, null]) {
      expect(dashaRequestSchema.safeParse({ moonLongitude, birthUtc: '2000-01-01T00:00:00Z' }).success).toBe(false);
    }
  });

  it("kundaliRequestSchema accepts dashaYearLength 'savana' and dashaLevels 3, rejects 'foo'", () => {
    const ok = kundaliRequestSchema.safeParse({ ...birth, dashaYearLength: 'savana', dashaLevels: 3 });
    expect(ok.success && ok.data.dashaYearLength).toBe('savana');
    expect(ok.success && ok.data.dashaLevels).toBe(3);
    expect(kundaliRequestSchema.safeParse({ ...birth, dashaYearLength: 'foo' }).success).toBe(false);
    expect(kundaliRequestSchema.safeParse({ ...birth, dashaLevels: 4 }).success).toBe(false);
  });

  it('kundaliRequestSchema still works without dasha options', () => {
    const ok = kundaliRequestSchema.safeParse(birth);
    expect(ok.success).toBe(true);
    expect(ok.success && ok.data.dashaYearLength).toBeUndefined();
  });
});
