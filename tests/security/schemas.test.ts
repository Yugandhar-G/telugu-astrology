import { describe, expect, it } from 'vitest';
import {
  blobPathnameSchema,
  chartForMatchSchema,
  ianaTimezoneSchema,
  isoDateSchema,
  kundaliRequestSchema,
  latitudeSchema,
  longitudeSchema,
  panchangQuerySchema,
  timeSchema,
} from '@/lib/validation/schemas';
import { parseSearchParams } from '@/lib/validation/http';

describe('primitive schemas', () => {
  it.each(['2026-12-09', '1800-01-01', '2200-12-31', '2024-02-29'])('accepts date %s', (d) => {
    expect(isoDateSchema.safeParse(d).success).toBe(true);
  });
  it.each(['2026-02-30', '1799-12-31', '2201-01-01', '2026-1-9', '', 'abc', '2025-02-29'])('rejects date %j', (d) => {
    expect(isoDateSchema.safeParse(d).success).toBe(false);
  });

  it.each(['12:05', '23:59:59', '00:00'])('accepts time %s', (t) => {
    expect(timeSchema.safeParse(t).success).toBe(true);
  });
  it.each(['24:00', '7:5', '12:60', '', 'abc'])('rejects time %j', (t) => {
    expect(timeSchema.safeParse(t).success).toBe(false);
  });

  it.each(['17.385', 0, -90, 90, '-90', 17.385])('accepts latitude %j', (v) => {
    expect(latitudeSchema.safeParse(v).success).toBe(true);
  });
  it('parses a numeric-string latitude to a number', () => {
    expect(latitudeSchema.parse('17.385')).toBe(17.385);
  });
  it.each([90.1, '90.1', '', 'abc', '1e2', ' 1', NaN, Infinity, null, undefined])('rejects latitude %j', (v) => {
    expect(latitudeSchema.safeParse(v).success).toBe(false);
  });
  it.each([-180.5, '-180.5', 180.01, ''])('rejects longitude %j', (v) => {
    expect(longitudeSchema.safeParse(v).success).toBe(false);
  });
  it.each([-180, 180, '78.4867'])('accepts longitude %j', (v) => {
    expect(longitudeSchema.safeParse(v).success).toBe(true);
  });

  it('validates IANA time zones', () => {
    expect(ianaTimezoneSchema.safeParse('Asia/Kolkata').success).toBe(true);
    expect(ianaTimezoneSchema.safeParse('America/New_York').success).toBe(true);
    expect(ianaTimezoneSchema.safeParse('Asia/Nowhere').success).toBe(false);
    expect(ianaTimezoneSchema.safeParse('').success).toBe(false);
  });

  it.each([
    ['pdfs/kundali_A__0123456789abcdef0123456789abcdef.pdf', true],
    ['pdfs/legacy name.pdf', true],
    ['pdfs/../x.pdf', false],
    ['other/x.pdf', false],
    ['pdfs/x.png', false],
    ['pdfs//x.pdf', false],
    ['pdfs/a\\b.pdf', false],
    ['pdfs/a?.pdf', false],
    ['pdfs/a#.pdf', false],
    ['pdfs/a\u0000.pdf', false],
    ['https://x.public.blob.vercel-storage.com/pdfs/a.pdf', false],
  ])('blob pathname %j valid=%s', (p, ok) => {
    expect(blobPathnameSchema.safeParse(p).success).toBe(ok);
  });
});

describe('request schemas', () => {
  const birth = {
    name: ' Synthetic Name ',
    birthDate: '1990-05-15',
    birthTime: '10:30',
    latitude: 17.385,
    longitude: 78.4867,
  };

  it('kundaliRequestSchema strips unknown keys, trims name and defaults birthPlace', () => {
    const parsed = kundaliRequestSchema.parse({ ...birth, injected: 'x' });
    expect(parsed).not.toHaveProperty('injected');
    expect(parsed.name).toBe('Synthetic Name');
    expect(parsed.birthPlace).toBe('Unknown');
    expect(kundaliRequestSchema.parse({ ...birth, birthPlace: '' }).birthPlace).toBe('Unknown');
    expect(kundaliRequestSchema.parse({ ...birth, birthPlace: 'Hyderabad' }).birthPlace).toBe('Hyderabad');
  });

  it('kundaliRequestSchema rejects a bad timezone and a missing name', () => {
    expect(kundaliRequestSchema.safeParse({ ...birth, timezone: 'Asia/Nowhere' }).success).toBe(false);
    expect(kundaliRequestSchema.safeParse({ ...birth, name: '   ' }).success).toBe(false);
  });

  it('chartForMatchSchema keeps extra chart fields such as planets', () => {
    const chart = {
      personName: 'Synthetic A',
      birthDate: '1990-05-15',
      birthTime: '10:30',
      latitude: 17.385,
      longitude: 78.4867,
      timezone: 'Asia/Kolkata',
      planets: [{ name: 'Sun' }],
    };
    expect(chartForMatchSchema.parse(chart)).toHaveProperty('planets', [{ name: 'Sun' }]);
  });

  it('panchang query without lat gives "Invalid lat: ..."', () => {
    const result = parseSearchParams(new URLSearchParams('date=2026-12-09&lng=78.4867'), panchangQuerySchema);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.response.status).toBe(400);
    return result.response.json().then((body) => {
      expect(body.success).toBe(false);
      expect(body.error).toMatch(/^Invalid lat: /);
    });
  });

  it('lat out of range gives the zod bound message', async () => {
    const result = parseSearchParams(new URLSearchParams('date=2026-12-09&lat=90.1&lng=0'), panchangQuerySchema);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(await result.response.json()).toEqual({
      success: false,
      error: 'Invalid lat: Number must be less than or equal to 90',
    });
  });
});
