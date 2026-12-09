// Server-side render check of PanchangCard (R-UI-1) with real calculatePanchang data.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PanchangCard } from '@/components/PanchangCard';
import { fetchPanchang } from '@/lib/vedastro/api';
import { transformPanchangResponse } from '@/lib/vedastro/transformers';
import { PLACES } from './reference';

async function render(date: string, place: { latitude: number; longitude: number }) {
  const response = await fetchPanchang({ date, ...place });
  const data = transformPanchangResponse(response, date, place.latitude, place.longitude);
  const html = renderToStaticMarkup(React.createElement(PanchangCard, { data }));
  // Text only, tags removed, whitespace collapsed.
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

describe('PanchangCard', () => {
  it('Hyderabad 2026-12-09: each element with "... వరకు" and the next element', async () => {
    const text = await render('2026-12-09', PLACES.hyderabad);
    expect(text).toContain('ధృతి (Dhriti) 8:39 AM వరకు');
    expect(text).toContain('తర్వాత శూలం (Shula) 9:24 AM, 10 Dec వరకు');
    expect(text).toContain('శుక్ల పాడ్యమి (Shukla Pratipada) 8:46 AM, 10 Dec వరకు');
    expect(text).toContain('జ్యేష్ఠ (Jyeshtha) 9:00 PM వరకు');
    expect(text).toContain('తర్వాత మూల (Mula)');
    expect(text).toContain('కింస్తుఘ్నం (Kimstughna) 7:32 PM వరకు');
    expect(text).toContain('మార్గశిరం');
    expect(text).toContain('పరాభవ');
    expect(text).toContain('బుధవారం (Wednesday)');
    expect(text).not.toContain('అధిక మాసం');
  });

  it('adhika month: prefixed name and badge', async () => {
    const text = await render('2026-05-17', PLACES.hyderabad);
    expect(text).toContain('అధిక జ్యేష్ఠం');
    expect(text).toContain('అధిక మాసం');
  });

  it('polar day without sunrise: note and --:-- timings', async () => {
    const text = await render('2026-12-09', PLACES.tromso);
    expect(text).toContain('No sunrise on this day');
    expect(text).toContain('--:-- - --:--');
  });
});
