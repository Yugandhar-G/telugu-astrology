// Request handling for the Vimshottari dasha API (spec-dasha.md R-B-8).
// Framework-free: the route files only read the JSON body and wrap the result,
// so this logic is unit-tested without building NextRequest objects.

import {
  computeVimshottari,
  DEFAULT_DASHA_YEAR_LENGTH,
  type DashaLevel,
  type DashaYearLength,
  type VimshottariResult,
} from '@/lib/dasha';
import { formatZodError } from '@/lib/validation/http';
import { dashaRequestSchema } from '@/lib/validation/dasha';
import type { ApiResponse } from '@/types/api';
import type { KundaliData } from '@/types/astrology';

export interface DashaApiResult {
  status: number;
  body: ApiResponse<VimshottariResult>;
}

export const DASHA_FAILED_MESSAGE = 'Failed to calculate dasha';

/** POST /api/dasha: validate the parsed JSON body and compute the dasha. */
export function handleDashaRequest(body: unknown): DashaApiResult {
  const parsed = dashaRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400, body: { success: false, error: formatZodError(parsed.error) } };
  }
  const { moonLongitude, birthUtc, yearLength, levels } = parsed.data;
  try {
    const data = computeVimshottari({ moonLongitude, birth: new Date(birthUtc) }, { yearLength, levels });
    return { status: 200, body: { success: true, data } };
  } catch (error) {
    // RangeError messages are short, fixed English texts written for callers.
    if (error instanceof RangeError) return { status: 400, body: { success: false, error: error.message } };
    console.error('[dasha]', error);
    return { status: 500, body: { success: false, error: DASHA_FAILED_MESSAGE } };
  }
}

export interface KundaliDashaOptions {
  dashaYearLength?: DashaYearLength;
  dashaLevels?: DashaLevel;
}

/**
 * Dasha for a computed kundali, from its sidereal Moon longitude and birthUtc.
 * Returns undefined (the kundali response then omits `dasha`) when either input
 * is missing or the module rejects it, so a dasha problem never fails the kundali.
 */
export function dashaForKundali(data: KundaliData, options: KundaliDashaOptions = {}): VimshottariResult | undefined {
  const moon = data.planets.find((p) => p.name === 'Moon');
  if (!moon || !Number.isFinite(moon.longitude) || !data.birthUtc) return undefined;
  try {
    return computeVimshottari(
      { moonLongitude: moon.longitude, birth: new Date(data.birthUtc) },
      { yearLength: options.dashaYearLength ?? DEFAULT_DASHA_YEAR_LENGTH, levels: options.dashaLevels ?? 2 },
    );
  } catch (error) {
    console.error('[kundali] dasha omitted', error);
    return undefined;
  }
}
