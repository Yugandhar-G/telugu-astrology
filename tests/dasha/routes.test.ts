import { describe, expect, it } from 'vitest';
import { POST as dashaRoute } from '@/app/api/dasha/route';
import { POST as kundaliRoute } from '@/app/api/kundali/route';
import { config as middlewareConfig } from '@/middleware';
import { jsonRequest } from '../security/helpers';

// Synthetic birth: Delhi, 23 Aug 1979 23:53 IST (the AstroSage example chart, minus seconds,
// which the kundali form does not send). India used IST (UTC+05:30) with no DST in 1979,
// so the UTC instant is 18:23:00Z. AstroSage prints the Moon in Purva Phalguni, Venus dasha
// balance at birth (research file astrosage_1979_fixture.json -> astrosagePrinted).
const birth = {
  name: 'Synthetic Name',
  birthDate: '1979-08-23',
  birthTime: '23:53',
  birthPlace: 'Delhi',
  latitude: 28.6667,
  longitude: 77.2167,
};

describe('POST /api/kundali dasha attachment', () => {
  it('returns birthUtc and a levels-2 julian dasha computed from the response Moon', async () => {
    const res = await kundaliRoute(jsonRequest('/api/kundali', birth));
    expect(res.status).toBe(200);
    const { success, data } = await res.json();
    expect(success).toBe(true);
    expect(data.birthUtc).toBe('1979-08-23T18:23:00.000Z');
    const moon = data.planets.find((p: { name: string }) => p.name === 'Moon');
    expect(data.dasha.input).toEqual({
      moonLongitude: moon.longitude,
      birthUtc: data.birthUtc,
      yearLength: 'julian',
      levels: 2,
    });
    expect(data.dasha.birthNakshatraIndex).toBe(10); // Purva Phalguni
    expect(data.dasha.mahadashas[0].lord).toBe('Venus');
    expect(data.dasha.mahadashas).toHaveLength(9);
    expect(data.dasha.mahadashas[0].antardashas).toHaveLength(9);
    expect(data.dasha.mahadashas[0].antardashas[0].pratyantardashas).toBeUndefined();
  });

  it('honours dashaYearLength and dashaLevels', async () => {
    const res = await kundaliRoute(
      jsonRequest('/api/kundali', { ...birth, dashaYearLength: 'savana', dashaLevels: 3 })
    );
    const { data } = await res.json();
    expect(data.dasha.yearLengthDays).toBe(360);
    expect(data.dasha.mahadashas[0].antardashas[0].pratyantardashas).toHaveLength(9);
  });

  it('rejects an unknown dashaYearLength with 400', async () => {
    const res = await kundaliRoute(jsonRequest('/api/kundali', { ...birth, dashaYearLength: 'foo' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toMatch(/^Invalid dashaYearLength: /);
  });
});

describe('POST /api/dasha', () => {
  const example = { moonLongitude: 137.817311, birthUtc: '1979-08-23T18:23:18Z', yearLength: 'julian', levels: 2 };

  it('200 with the computed dasha (Venus MD end from the independent calculator, spec-dasha #10)', async () => {
    const res = await dashaRoute(jsonRequest('/api/dasha', example));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.mahadashas[0].end).toBe('1992-12-01T02:33:57.580Z');
  });

  it('400 Invalid JSON body for malformed JSON', async () => {
    const res = await dashaRoute(jsonRequest('/api/dasha', '{oops'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ success: false, error: 'Invalid JSON body' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('400 with the zod path for invalid input', async () => {
    const res = await dashaRoute(jsonRequest('/api/dasha', { ...example, levels: 4 }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Invalid levels: /);
  });

  it('is public: the middleware matcher does not cover /api/dasha or /api/kundali', () => {
    for (const pattern of middlewareConfig.matcher) {
      expect(pattern.startsWith('/api/dasha')).toBe(false);
      expect(pattern.startsWith('/api/kundali')).toBe(false);
    }
  });
});
