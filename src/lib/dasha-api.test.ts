import { afterEach, describe, expect, it, vi } from 'vitest';
import * as dasha from '@/lib/dasha';
import { dashaForKundali, handleDashaRequest } from './dasha-api';
import type { KundaliData } from '@/types/astrology';

// R-B-8 example. Moon 137.817311 = pyswisseph 2.10.03 SE Lahiri for Delhi, 23 Aug 1979 23:53:18 IST;
// expected Venus MD end 1992-12-01T02:33:57.580Z from the independent exact-rational calculator (spec-dasha.md #10).
const EXAMPLE = { moonLongitude: 137.817311, birthUtc: '1979-08-23T18:23:18Z', yearLength: 'julian', levels: 2 };

afterEach(() => vi.restoreAllMocks());

describe('handleDashaRequest', () => {
  it('returns 200 with the R-B-8 example', () => {
    const res = handleDashaRequest(EXAMPLE);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const data = res.body.data!;
    expect(data.mahadashas[0].lord).toBe('Venus');
    expect(data.mahadashas[0].end).toBe('1992-12-01T02:33:57.580Z');
    expect(data.mahadashas[0].antardashas).toHaveLength(9);
    expect(data.mahadashas[0].antardashas![0].pratyantardashas).toBeUndefined();
  });

  it('defaults to julian and levels 2', () => {
    const res = handleDashaRequest({ moonLongitude: 137.817311, birthUtc: '1979-08-23T18:23:18Z' });
    expect(res.body.data!.input.yearLength).toBe('julian');
    expect(res.body.data!.input.levels).toBe(2);
    expect(res.body.data!.yearLengthDays).toBe(365.25);
  });

  it('levels 3 includes pratyantardashas; savana uses 360-day years', () => {
    const res = handleDashaRequest({ ...EXAMPLE, levels: 3, yearLength: 'savana' });
    expect(res.status).toBe(200);
    expect(res.body.data!.yearLengthDays).toBe(360);
    expect(res.body.data!.mahadashas[0].antardashas![0].pratyantardashas).toHaveLength(9);
  });

  it('accepts an offset birth time equal to the UTC instant', () => {
    const res = handleDashaRequest({ ...EXAMPLE, birthUtc: '1979-08-23T23:53:18+05:30' });
    expect(res.body.data!.input.birthUtc).toBe('1979-08-23T18:23:18.000Z');
    expect(res.body.data!.mahadashas[0].end).toBe('1992-12-01T02:33:57.580Z');
  });

  it.each([
    ['empty body', {}, /^Invalid moonLongitude: /],
    ['string longitude', { ...EXAMPLE, moonLongitude: 'x' }, /^Invalid moonLongitude: /],
    ['date without time', { ...EXAMPLE, birthUtc: '1979-08-23' }, /^Invalid birthUtc: /],
    ['unknown year length', { ...EXAMPLE, yearLength: 'tropical' }, /^Invalid yearLength: /],
    ['levels 4', { ...EXAMPLE, levels: 4 }, /^Invalid levels: Expected 1, 2 or 3$/],
    ['null body', null, /^Invalid request: /],
    ['array body', [], /^Invalid request: /],
  ])('400 for %s', (_name, body, error) => {
    const res = handleDashaRequest(body);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(error);
    expect(res.body.data).toBeUndefined();
  });

  it('a RangeError from the module becomes 400 with its message', () => {
    vi.spyOn(dasha, 'computeVimshottari').mockImplementation(() => {
      throw new RangeError('birth is outside the supported date range');
    });
    const res = handleDashaRequest(EXAMPLE);
    expect(res).toEqual({ status: 400, body: { success: false, error: 'birth is outside the supported date range' } });
  });

  it('any other error becomes a generic 500 and is logged, not returned', () => {
    vi.spyOn(dasha, 'computeVimshottari').mockImplementation(() => {
      throw new Error('internal detail /secret/path');
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = handleDashaRequest(EXAMPLE);
    expect(res).toEqual({ status: 500, body: { success: false, error: 'Failed to calculate dasha' } });
    expect(JSON.stringify(res)).not.toContain('secret');
    expect(log).toHaveBeenCalled();
  });
});

function chart(overrides: Partial<KundaliData> = {}): KundaliData {
  return {
    personName: 'Synthetic', birthDate: '1979-08-23', birthTime: '23:53', birthPlace: 'Delhi',
    latitude: 28.6667, longitude: 77.2167, timezone: 'Asia/Kolkata',
    planets: [{ name: 'Moon', longitude: 137.817311, latitude: 0, sign: 'Leo', house: 1,
      nakshatra: { name: 'Purva Phalguni', lord: 'Venus', padam: 2 }, nakshatraLord: 'Venus', dignity: '' }],
    houses: [], lagna: '', lagnaLord: '', moonSign: '', sunSign: '',
    birthUtc: '1979-08-23T18:23:18.000Z',
    ...overrides,
  };
}

describe('dashaForKundali', () => {
  it('computes from the Moon longitude and birthUtc with defaults julian / 2', () => {
    const d = dashaForKundali(chart())!;
    expect(d.input).toEqual({ moonLongitude: 137.817311, birthUtc: '1979-08-23T18:23:18.000Z', yearLength: 'julian', levels: 2 });
    expect(d.mahadashas[0].end).toBe('1992-12-01T02:33:57.580Z');
  });

  it('passes the options through', () => {
    const d = dashaForKundali(chart(), { dashaYearLength: 'savana', dashaLevels: 1 })!;
    expect(d.input.yearLength).toBe('savana');
    expect(d.mahadashas[0].antardashas).toBeUndefined();
  });

  it('is undefined without a Moon or without birthUtc (kundali still succeeds)', () => {
    expect(dashaForKundali(chart({ planets: [] }))).toBeUndefined();
    expect(dashaForKundali(chart({ birthUtc: undefined }))).toBeUndefined();
  });

  it('is undefined (and logged) if the module throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(dashaForKundali(chart({ birthUtc: 'not a date' }))).toBeUndefined();
  });
});
