import { afterEach, describe, expect, it, vi } from 'vitest';

// Make every calculation throw an error carrying an internal detail.
vi.mock('@/lib/vedastro/api', () => {
  const boom = async () => {
    throw new Error('internal-detail-123');
  };
  return { fetchPanchang: boom, fetchKundali: boom, fetchMatchmaking: boom };
});

import { GET as panchang } from '@/app/api/panchang/route';
import { POST as kundali } from '@/app/api/kundali/route';
import { POST as matchmaking } from '@/app/api/matchmaking/route';
import { getRequest, jsonRequest } from './helpers';

const chart = {
  personName: 'Synthetic A',
  birthDate: '1990-05-15',
  birthTime: '10:30',
  latitude: 17.385,
  longitude: 78.4867,
  timezone: 'Asia/Kolkata',
};

afterEach(() => vi.restoreAllMocks());

describe('calculator 500s are generic', () => {
  it.each([
    ['panchang', () => panchang(getRequest('/api/panchang?date=2026-12-09&lat=17.385&lng=78.4867')), 'Failed to calculate panchang'],
    [
      'kundali',
      () => kundali(jsonRequest('/api/kundali', { name: 'Synthetic A', birthDate: '1990-05-15', birthTime: '10:30', latitude: 17.385, longitude: 78.4867 })),
      'Failed to calculate kundali',
    ],
    ['matchmaking', () => matchmaking(jsonRequest('/api/matchmaking', { person1Chart: chart, person2Chart: chart })), 'Failed to calculate matchmaking'],
  ])('%s', async (_name, call, message) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await call();
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('internal-detail-123');
    expect(JSON.parse(text)).toEqual({ success: false, error: message });
    expect(String(logged.mock.calls[0]?.[1])).toContain('internal-detail-123');
  });
});
