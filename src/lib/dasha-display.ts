// Text helpers for showing a Vimshottari dasha (Telugu first, English alongside).
// No React and no Tailwind classes here; the component owns markup and styling.

import { formatInTimeZone } from 'date-fns-tz';
import type { DashaLord, DashaYearLength, VimshottariResult } from '@/lib/dasha';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';

export const DASHA_FALLBACK_TIMEZONE = 'Asia/Kolkata';

/** Display order of the year-length selector (default first). */
export const DASHA_YEAR_LENGTH_ORDER: readonly DashaYearLength[] = ['julian', 'gregorian', 'sidereal', 'savana'];

export const DASHA_YEAR_LENGTH_ENGLISH: Readonly<Record<DashaYearLength, string>> = {
  julian: 'Julian year, 365.25 days (default)',
  gregorian: 'Gregorian year, 365.2425 days',
  sidereal: 'Sidereal year, 365.2564 days',
  savana: 'Savana year, 360 days',
};

/** "శుక్రుడు (Venus)" */
export function dashaLordLabel(lord: DashaLord): string {
  return `${TELUGU_LABELS.astrology.planets[lord]} (${lord})`;
}

/** `dd MMM yyyy` in the chart's time zone; an unknown zone falls back to Asia/Kolkata. */
export function formatDashaDate(iso: string, timezone: string): string {
  try {
    return formatInTimeZone(iso, timezone, 'dd MMM yyyy');
  } catch {
    return formatInTimeZone(iso, DASHA_FALLBACK_TIMEZONE, 'dd MMM yyyy');
  }
}

/** "13 సంవత్సరాలు 3 నెలలు 9 రోజులు" (12 × 30-day convention, from the module). */
export function balanceYmdText(ymd: VimshottariResult['balanceAtBirth']['ymd']): string {
  const l = TELUGU_LABELS.dasha;
  return `${ymd.years} ${l.years} ${ymd.months} ${l.months} ${ymd.days} ${l.days}`;
}

/** "13 y 3 m 9 d" */
export function balanceYmdEnglish(ymd: VimshottariResult['balanceAtBirth']['ymd']): string {
  return `${ymd.years} y ${ymd.months} m ${ymd.days} d`;
}

/** 365.25 → "365.25", 365.256363004 → "365.2564". */
export function yearLengthDaysText(days: number): string {
  return String(Number(days.toFixed(4)));
}
