// API contract of the panchang (R-API-1, test 16): legacy string fields still present, new fields
// typed and passed through the transformer and the /api/panchang route.
// Expected element values: fixture `panchang` row hyderabad 2026-12-09 (Swiss Ephemeris 2.10.03).
import { describe, expect, it } from 'vitest';
import { GET as panchangRoute } from '@/app/api/panchang/route';
import { TELUGU_LABELS, translatePanchangName } from '@/lib/constants/telugu-labels';
import { KARANAS, TITHIS, YOGAS } from '@/lib/astro/names';
import { tithiName } from '@/lib/astro/elements';
import { fetchPanchang } from '@/lib/vedastro/api';
import { transformPanchangResponse } from '@/lib/vedastro/transformers';
import type { PanchangData } from '@/types/astrology';
import { getRequest } from '../security/helpers';

const LEGACY_STRING_KEYS = ['tithi', 'nakshatra', 'yoga', 'karana', 'vara', 'masa', 'teluguMasa', 'samvatsara', 'paksha', 'sunrise', 'sunset'] as const;
const WINDOW_KEYS = ['rahuKalam', 'yamagandam', 'gulikaKalam', 'abhijitMuhurtham'] as const;
const NEW_KEYS = [
  'timezone', 'sunriseUtc', 'sunsetUtc', 'nextSunriseUtc', 'sunriseFallback', 'masaIndex', 'isAdhika', 'isNija',
  'kshayaMasa', 'samvatsaraIndex', 'tithiSegments', 'nakshatraSegments', 'yogaSegments', 'karanaSegments',
] as const;

describe('fetchPanchang response', () => {
  it('Hyderabad 2026-12-09: legacy keys are non-empty strings, new keys present', async () => {
    const r = await fetchPanchang({ date: '2026-12-09', latitude: 17.385, longitude: 78.4867 });
    for (const key of LEGACY_STRING_KEYS) {
      expect(typeof r[key]).toBe('string');
      expect((r[key] as string).length).toBeGreaterThan(0);
    }
    for (const key of WINDOW_KEYS) {
      expect(r[key]).toEqual({ start: expect.stringMatching(/^\d{1,2}:\d{2} [AP]M$/), end: expect.stringMatching(/^\d{1,2}:\d{2} [AP]M$/) });
    }
    for (const key of NEW_KEYS) expect(r).toHaveProperty(key);
    expect(r).toMatchObject({
      tithi: 'Shukla Pratipada', nakshatra: 'Jyeshtha', yoga: 'Dhriti', karana: 'Kimstughna', vara: 'Wednesday',
      masa: 'మార్గశిరం', samvatsara: 'పరాభవ', timezone: 'Asia/Kolkata', sunriseFallback: false,
    });
    expect(r.yogaSegments!.map(s => s.name)).toEqual(['Dhriti', 'Shula']);
  });

  it('derives the zone from the coordinates, not the request (New York DST day)', async () => {
    const r = await fetchPanchang({ date: '2024-03-10', latitude: 40.7128, longitude: -74.006, timezone: 'Asia/Kolkata' });
    expect(r.timezone).toBe('America/New_York');
    expect(r.vara).toBe('Sunday');
  });
});

describe('transformPanchangResponse', () => {
  it('passes the new fields through', async () => {
    const r = await fetchPanchang({ date: '2026-05-17', latitude: 17.385, longitude: 78.4867 });
    const data = transformPanchangResponse(r, '2026-05-17', 17.385, 78.4867);
    expect(data).toMatchObject({ date: '2026-05-17', masa: 'అధిక జ్యేష్ఠం', isAdhika: true, isNija: false, masaIndex: 2, vara: 'Sunday' });
    expect(data.tithiSegments).toEqual(r.tithiSegments);
    expect(data.karanaSegments.length).toBeGreaterThan(0);
  });

  it('defaults the new fields for an old-style response (backward compatible)', () => {
    const data: PanchangData = transformPanchangResponse({ tithi: 'Shukla Pratipada', masa: 'చైత్రం' }, '2026-03-19', 0, 0);
    expect(data).toMatchObject({
      tithi: 'Shukla Pratipada', masa: 'చైత్రం', vara: '', sunriseUtc: null, sunsetUtc: null, nextSunriseUtc: null,
      sunriseFallback: false, masaIndex: null, isAdhika: false, isNija: false, kshayaMasa: null, samvatsaraIndex: null,
      tithiSegments: [], nakshatraSegments: [], yogaSegments: [], karanaSegments: [],
    });
  });
});

describe('GET /api/panchang', () => {
  it('returns the transformed data with segments', async () => {
    const res = await panchangRoute(getRequest('/api/panchang?date=2026-12-09&lat=17.385&lng=78.4867'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.date).toBe('2026-12-09');
    expect(body.data.sunrise).toBe('6:34 AM');
    expect(body.data.yogaSegments[0]).toMatchObject({ index: 7, name: 'Dhriti', endsAtLocal: '8:39 AM' });
  });
});

describe('Telugu panchang labels (R-LBL-1)', () => {
  it('translates all 30 tithis, 27 yogas, 11 karanas and 7 weekdays', () => {
    for (let i = 0; i < 30; i++) expect(translatePanchangName('tithi', tithiName(i))).not.toMatch(/[A-Za-z]/);
    expect(new Set(TITHIS).size).toBe(16);
    for (const yoga of YOGAS) expect(translatePanchangName('yoga', yoga)).not.toMatch(/[A-Za-z]/);
    for (const karana of KARANAS) expect(translatePanchangName('karana', karana)).not.toMatch(/[A-Za-z]/);
    for (const day of ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) {
      expect(translatePanchangName('vara', day)).not.toMatch(/[A-Za-z]/);
    }
  });

  it('formats tithis with the paksha, Purnima/Amavasya alone', () => {
    expect(translatePanchangName('tithi', 'Shukla Pratipada')).toBe('శుక్ల పాడ్యమి');
    expect(translatePanchangName('tithi', 'Krishna Amavasya')).toBe('అమావాస్య');
    expect(translatePanchangName('tithi', 'Shukla Purnima')).toBe('పౌర్ణమి');
    expect(translatePanchangName('yoga', 'Shukla')).toBe('శుక్లం'); // yoga, not the paksha
    expect(translatePanchangName('nakshatra', 'Mrigashira')).toBe('మృగశిర');
  });

  it('leaves unknown names in English', () => {
    expect(translatePanchangName('yoga', 'Unknown')).toBe('Unknown');
    expect(translatePanchangName('tithi', 'constructor')).toBe('constructor');
    expect(translatePanchangName('karana', 'toString')).toBe('toString');
  });

  it('has the "until" and "next" words used by the card', () => {
    expect(TELUGU_LABELS.panchang.until).toBe('వరకు');
    expect(TELUGU_LABELS.panchang.next).toBe('తర్వాత');
  });
});
