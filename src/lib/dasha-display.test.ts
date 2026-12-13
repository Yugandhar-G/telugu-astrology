import { describe, expect, it } from 'vitest';
import { DASHA_YEAR_LENGTHS } from '@/lib/dasha';
import {
  DASHA_YEAR_LENGTH_ENGLISH,
  DASHA_YEAR_LENGTH_ORDER,
  balanceYmdEnglish,
  balanceYmdText,
  dashaLordLabel,
  formatDashaDate,
  yearLengthDaysText,
} from './dasha-display';

describe('dasha display helpers', () => {
  it('lord label uses the existing planets map (spec R-B-4)', () => {
    expect(dashaLordLabel('Venus')).toBe('శుక్రుడు (Venus)');
    expect(dashaLordLabel('Ketu')).toBe('కేతు (Ketu)');
  });

  it('formats in the given zone and falls back to Asia/Kolkata', () => {
    // 1992-12-01T02:33:57.580Z is 1 Dec 08:03 IST and 30 Nov 21:33 in New York (EST, UTC-5).
    expect(formatDashaDate('1992-12-01T02:33:57.580Z', 'Asia/Kolkata')).toBe('01 Dec 1992');
    expect(formatDashaDate('1992-12-01T02:33:57.580Z', 'America/New_York')).toBe('30 Nov 1992');
    expect(formatDashaDate('1992-12-01T02:33:57.580Z', 'Not/AZone')).toBe('01 Dec 1992');
  });

  it('balance text in Telugu and English', () => {
    const ymd = { years: 13, months: 3, days: 9 };
    expect(balanceYmdText(ymd)).toBe('13 సంవత్సరాలు 3 నెలలు 9 రోజులు');
    expect(balanceYmdEnglish(ymd)).toBe('13 y 3 m 9 d');
  });

  it('year-length days text and option coverage', () => {
    expect(yearLengthDaysText(365.25)).toBe('365.25');
    expect(yearLengthDaysText(365.256363004)).toBe('365.2564');
    expect(yearLengthDaysText(360)).toBe('360');
    expect([...DASHA_YEAR_LENGTH_ORDER].sort()).toEqual(Object.keys(DASHA_YEAR_LENGTHS).sort());
    for (const key of DASHA_YEAR_LENGTH_ORDER) {
      expect(DASHA_YEAR_LENGTH_ENGLISH[key]).toContain(yearLengthDaysText(DASHA_YEAR_LENGTHS[key]));
    }
  });
});
