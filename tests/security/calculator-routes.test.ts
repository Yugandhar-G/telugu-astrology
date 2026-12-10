import { describe, expect, it } from 'vitest';
import { GET as panchang } from '@/app/api/panchang/route';
import { POST as kundali } from '@/app/api/kundali/route';
import { POST as matchmaking } from '@/app/api/matchmaking/route';
import { GET as timezone } from '@/app/api/timezone/route';
import { getRequest, jsonRequest } from './helpers';

// Synthetic birth data (Hyderabad coordinates).
const birth = { name: 'Synthetic Name', birthDate: '1990-05-15', birthTime: '10:30', latitude: 17.385, longitude: 78.4867 };

describe('calculator routes: validation', () => {
  it('panchang without lat gives 400 "Invalid lat: ..."', async () => {
    const res = await panchang(getRequest('/api/panchang?date=2026-12-09&lng=78.4867'));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toMatch(/^Invalid lat: /);
  });

  it.each([
    ['date=2026-02-30&lat=17.385&lng=78.4867', /^Invalid date: /],
    ['date=2026-12-09&lat=90.1&lng=78.4867', /^Invalid lat: Number must be less than or equal to 90$/],
    ['date=2026-12-09&lat=17.385&lng=', /^Invalid lng: /],
  ])('panchang rejects %s', async (qs, error) => {
    const res = await panchang(getRequest(`/api/panchang?${qs}`));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(error);
  });

  it('kundali rejects bad input with the field name', async () => {
    const res = await kundali(jsonRequest('/api/kundali', { ...birth, birthTime: '24:00' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Invalid birthTime: /);
    const bad = await kundali(jsonRequest('/api/kundali', '{oops'));
    expect(await bad.json()).toEqual({ success: false, error: 'Invalid JSON body' });
  });

  it('matchmaking rejects a missing chart', async () => {
    const res = await matchmaking(jsonRequest('/api/matchmaking', { person1Chart: {} }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Invalid person1Chart\.personName: /);
  });

  it('timezone rejects lng out of range', async () => {
    const res = await timezone(getRequest('/api/timezone?lat=0&lng=-180.5'));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Invalid lng: /);
  });
});

describe('calculator routes: success shapes unchanged', () => {
  it('timezone returns {timezone, offsetHours, offsetLabel}', async () => {
    const res = await timezone(getRequest('/api/timezone?lat=17.385&lng=78.4867'));
    expect(await res.json()).toEqual({
      success: true,
      data: { timezone: 'Asia/Kolkata', offsetHours: 5.5, offsetLabel: 'UTC+05:30' },
    });
  });

  it('panchang accepts numeric-string coordinates and the ignored timezone param', async () => {
    const res = await panchang(getRequest('/api/panchang?date=2026-12-09&lat=17.385&lng=78.4867&timezone=Asia/Kolkata'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeTypeOf('object');
  });

  it('kundali returns data with the defaulted birthPlace, and matchmaking accepts two such charts', async () => {
    const res = await kundali(jsonRequest('/api/kundali', { ...birth, extra: 'stripped' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ personName: 'Synthetic Name', birthPlace: 'Unknown', timezone: 'Asia/Kolkata' });
    expect(Array.isArray(body.data.planets)).toBe(true);

    const other = await kundali(jsonRequest('/api/kundali', { ...birth, name: 'Synthetic Other', birthDate: '1992-08-20' }));
    const match = await matchmaking(
      jsonRequest('/api/matchmaking', { person1Chart: body.data, person2Chart: (await other.json()).data })
    );
    expect(match.status).toBe(200);
    expect((await match.json()).success).toBe(true);
  });
});
