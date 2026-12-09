// zod schemas for Vimshottari dasha options (spec-dasha.md R-B-8).
// The enum values mirror DASHA_YEAR_LENGTHS / DashaLevel in src/lib/dasha.ts;
// src/lib/validation/dasha.test.ts checks they stay in sync.

import { z } from 'zod';

export const dashaYearLengthSchema = z.enum(['julian', 'gregorian', 'sidereal', 'savana']);

export const dashaLevelsSchema = z.union([z.literal(1), z.literal(2), z.literal(3)], {
  // zod's default union message is just "Invalid input".
  errorMap: () => ({ message: 'Expected 1, 2 or 3' }),
});

/** Optional dasha options accepted by POST /api/kundali. */
export const dashaKundaliOptionsShape = {
  dashaYearLength: dashaYearLengthSchema.optional(),
  dashaLevels: dashaLevelsSchema.optional(),
};

/** Body of POST /api/dasha. Unknown keys are stripped (zod default). */
export const dashaRequestSchema = z.object({
  moonLongitude: z.number().finite(),
  birthUtc: z.string().datetime({ offset: true }),
  yearLength: dashaYearLengthSchema.default('julian'),
  levels: dashaLevelsSchema.default(2),
});

export type DashaRequest = z.output<typeof dashaRequestSchema>;
