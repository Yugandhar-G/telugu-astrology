// zod schemas for every src/app/api/** input.

import { z } from 'zod';
import { dashaKundaliOptionsShape } from './dasha';

/** Supported calendar range (single source; sibling specs may tighten it). */
export const SUPPORTED_DATE_RANGE = { min: '1800-01-01', max: '2200-12-31' } as const;

function isRealCalendarDate(value: string): boolean {
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const isoDateSchema = z.string().superRefine((value, ctx) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected a date in YYYY-MM-DD format' });
  } else if (!isRealCalendarDate(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Not a real calendar date' });
  } else if (value < SUPPORTED_DATE_RANGE.min || value > SUPPORTED_DATE_RANGE.max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Date must be between ${SUPPORTED_DATE_RANGE.min} and ${SUPPORTED_DATE_RANGE.max}`,
    });
  }
});

export const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Expected a time in HH:mm or HH:mm:ss format');

// Numbers, or numeric strings (query params). Not z.coerce: '' would coerce to 0.
const numericString = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/, 'Expected a number')
  .transform(Number);

function coordinateSchema(min: number, max: number) {
  return z
    .union([z.number(), numericString], {
      errorMap: (_issue, ctx) => ({ message: ctx.data === undefined ? 'Required' : 'Expected a number' }),
    })
    .pipe(z.number().finite().min(min).max(max));
}

export const latitudeSchema = coordinateSchema(-90, 90);
export const longitudeSchema = coordinateSchema(-180, 180);

export const ianaTimezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((timeZone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown time zone');

export const panchangQuerySchema = z.object({
  date: isoDateSchema,
  lat: latitudeSchema,
  lng: longitudeSchema,
  // Accepted and ignored: the server resolves the zone from the coordinates.
  timezone: z.string().max(64).optional(),
});

export const timezoneQuerySchema = z.object({
  lat: latitudeSchema,
  lng: longitudeSchema,
});

export const kundaliBirthSchema = z.object({
  name: z.string().trim().min(1).max(100),
  birthDate: isoDateSchema,
  birthTime: timeSchema,
  // The route used `birthPlace || 'Unknown'`, so an empty string also defaults.
  birthPlace: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => value || 'Unknown'),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  timezone: ianaTimezoneSchema.optional(),
});

// Unknown keys are stripped (zod default), not rejected.
export const kundaliRequestSchema = kundaliBirthSchema.extend({
  // Dasha options (spec-dasha.md R-B-8): dashaYearLength, dashaLevels.
  ...dashaKundaliOptionsShape,
});

// Stored charts carry extra fields (planets, houses, ...) that the matchmaking
// transformer reads, so unknown keys pass through.
export const chartForMatchSchema = z
  .object({
    personName: z.string().min(1).max(100),
    birthDate: isoDateSchema,
    birthTime: timeSchema,
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    timezone: ianaTimezoneSchema,
  })
  .passthrough();

export const matchmakingRequestSchema = z.object({
  person1Chart: chartForMatchSchema,
  person2Chart: chartForMatchSchema,
});

// No .email(): the message must not hint at the configured value.
export const loginSchema = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
});

export const uploadFieldsSchema = z.object({
  filename: z.string().max(200).optional(),
});

export const blobPathnameSchema = z
  .string()
  .max(512)
  .refine((p) => p.startsWith('pdfs/'), 'Must start with pdfs/')
  .refine((p) => p.endsWith('.pdf'), 'Must end with .pdf')
  .refine(
    (p) => !p.split('/').includes('..') && !p.includes('//') && !p.includes('\\') && !p.includes('?') && !p.includes('#'),
    'Contains a forbidden sequence'
  )
  .refine((p) => !/\p{Cc}/u.test(p), 'Contains control characters');

export const deletePdfSchema = z.object({
  pathname: blobPathnameSchema,
});
