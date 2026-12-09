// Render test (react-dom/server, node environment: no DOM library needed).
// Proves the initial markup: balance and year-length lines, highlight classes,
// aria-expanded/aria-controls, default expansion, pre-birth muting, and the
// select being excluded from the PDF capture.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { computeVimshottari } from '@/lib/dasha';
import { DashaTimeline } from './DashaTimeline';

// F79: Moon 137.817311 = pyswisseph 2.10.03 SE Lahiri sidereal Moon for Delhi, 23 Aug 1979 23:53:18 IST.
// Expected boundaries below come from spec-dasha.md (independent exact-rational calculator, rows 9-12, 20).
const F79 = computeVimshottari({ moonLongitude: 137.817311, birth: new Date('1979-08-23T18:23:18Z') });
const NOW = new Date('2026-12-09T00:00:00Z'); // spec row 20: MD 4 Rahu, AD 4 Ketu

function render(now: Date = NOW, timezone = 'Asia/Kolkata', dasha = F79): string {
  return renderToStaticMarkup(createElement(DashaTimeline, { dasha, timezone, now }));
}

/** Opening tags of all <button> elements, in document order. */
function buttons(html: string): string[] {
  return html.match(/<button[^>]*>/g) ?? [];
}

describe('DashaTimeline (static render)', () => {
  const html = render();

  it('shows the title, balance at birth and visible year-length line', () => {
    expect(html).toContain('వింశోత్తరి దశ');
    expect(html).toContain('(Vimshottari Dasha)');
    const balance = html.match(/<p[^>]*data-testid="dasha-balance"[^>]*>(.*?)<\/p>/)![1].replace(/<[^>]+>/g, '');
    // spec row 9: Venus, ymd 13/3/9.
    expect(balance).toBe(
      'జన్మ దశా శేషం (Balance at birth): శుక్రుడు (Venus) 13 సంవత్సరాలు 3 నెలలు 9 రోజులు (13 y 3 m 9 d)'
    );
    const yl = html.match(/<p[^>]*data-testid="dasha-year-length"[^>]*>(.*?)<\/p>/)![1].replace(/<[^>]+>/g, '');
    expect(yl).toBe('సంవత్సర ప్రమాణం (Year length): 365.25 రోజులు (days)');
  });

  it('labels the year-length select, offers 4 options with English, defaults to julian, and hides it from html2canvas', () => {
    const wrapper = html.match(/<div[^>]*data-html2canvas-ignore="true"[^>]*>(.*?)<\/div>/)![1];
    const id = wrapper.match(/<select id="([^"]+)"/)![1];
    expect(wrapper).toContain(`<label for="${id}"`);
    const options = wrapper.match(/<option[^>]*>.*?<\/option>/g)!;
    expect(options).toHaveLength(4);
    expect(options[0]).toContain('value="julian"');
    expect(options[0]).toContain('selected=""');
    expect(options[0]).toContain('జూలియన్ సంవత్సరం (365.25 రోజులు) – Julian year, 365.25 days (default)');
    expect(options[3]).toContain('సావన సంవత్సరం (360 రోజులు) – Savana year, 360 days');
  });

  it('renders 9 MD buttons in order with Telugu + English lord and dates; birth MD starts at birth', () => {
    const mdButtons = html.match(/<button[^>]*aria-controls="[^"]*-md-\d"[^>]*>.*?<\/button>/g)!;
    expect(mdButtons).toHaveLength(9);
    const text = mdButtons.map((b) => b.replace(/<[^>]+>/g, ''));
    expect(text[0]).toContain('శుక్రుడు (Venus)');
    // Venus MD: birth 23 Aug 1979 (IST) to 1992-12-01T02:33:57.580Z = 01 Dec 1992 IST; "from birth" flag.
    expect(text[0]).toContain('23 Aug 1979 – 01 Dec 1992(జననం నుండి / from birth)');
    expect(text[4]).toContain('రాహు (Rahu)');
    // Rahu MD: 2015-12-01T20:33:57.580Z (02 Dec 2015 IST) to 2033-12-01T08:33:57.580Z.
    expect(text[4]).toContain('02 Dec 2015 – 01 Dec 2033');
    expect(text.map((t) => t.match(/\((\w+)\)/)![1])).toEqual([
      'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury', 'Ketu',
    ]);
  });

  it('every button is type=button with aria-expanded/aria-controls pointing at an existing list, and a focus ring', () => {
    for (const b of buttons(html)) {
      expect(b).toContain('type="button"');
      expect(b).toMatch(/aria-expanded="(true|false)"/);
      const controls = b.match(/aria-controls="([^"]+)"/)![1];
      expect(html).toContain(`id="${controls}"`);
      expect(b).toContain('min-h-[44px]');
      expect(b).toContain('focus:ring-2 focus:ring-primary-500');
    }
  });

  it('expands only the running MD (Rahu) and no AD; highlights Rahu MD and Ketu AD', () => {
    const md = buttons(html).filter((b) => /-md-\d"/.test(b));
    expect(md.map((b) => b.includes('aria-expanded="true"'))).toEqual([
      false, false, false, false, true, false, false, false, false,
    ]);
    const ad = buttons(html).filter((b) => /-ad-/.test(b));
    expect(ad).toHaveLength(9); // only Rahu's ADs are rendered
    expect(ad.every((b) => b.includes('aria-expanded="false"'))).toBe(true);
    const current = buttons(html).filter((b) => b.includes('data-current="true"'));
    expect(current).toHaveLength(2);
    expect(current[0]).toContain('-md-4"');
    expect(current[1]).toContain('-ad-4-4"'); // AD 4 = Ketu (spec row 20)
    for (const b of current) expect(b).toContain('bg-primary-50 border-l-4 border-primary-600');
    // AA on the bg-primary-50 row: the year count is gray-600 (gray-500 was ~4.3:1, review round 1 UI F4).
    const rahuRow = html.slice(html.indexOf(current[0]), html.indexOf('</button>', html.indexOf(current[0])));
    expect(rahuRow).toContain('text-gray-600">18 y</span>');
    // Explicit line height on the badge so html2canvas does not drop the glyphs below the pill (UI F3).
    expect(rahuRow).toContain('inline-flex items-center gap-1 rounded-full bg-primary-600 text-white text-xs leading-5');
    // The separator space comes from gap-1, not a text space that inline-flex would collapse (UI N1).
    expect(html.match(/ప్రస్తుతం<\/span>· Current/g)).toHaveLength(2);
    expect(html).toContain('bg-primary-600 text-white');
    // Collapsed lists exist but are hidden.
    expect(html.match(/<ul id="[^"]*-md-0"[^>]*hidden=""/)).not.toBeNull();
  });

  it('no highlight and nothing expanded when now is outside the cycle', () => {
    const outside = render(new Date('2092-12-01T02:33:57.580Z')); // cycle end, half-open (row 20)
    expect(outside).not.toContain('data-current');
    expect(outside).not.toContain('aria-expanded="true"');
  });

  it('mutes pre-birth ADs and flags them (Venus MD at birth: Ven, Sun, Moon ADs end before birth)', () => {
    const atBirth = render(new Date('1979-08-23T18:23:18Z'));
    const adItems = atBirth.match(/<li class="[^"]*"><button[^>]*-ad-0-\d"[^>]*>.*?<\/button>/g)!;
    expect(adItems).toHaveLength(9);
    // text-gray-500, not the spec's gray-400: 4.83:1 vs 2.54:1 on white (review round 1 UI F2, WCAG AA).
    const muted = adItems.map((li) => li.startsWith('<li class="text-gray-500"'));
    expect(muted).toEqual([true, true, true, false, false, false, false, false, false]); // spec row 11
    expect(adItems[0]).toContain('జననానికి ముందు</span> / before birth');
    expect(adItems[3]).not.toContain('before birth');
    // At birth the running AD is Mars (index 3).
    expect(adItems[3]).toContain('data-current="true"');
  });

  it('falls back to Asia/Kolkata for an unknown time zone', () => {
    expect(render(NOW, 'Not/AZone')).toContain('23 Aug 1979 – 01 Dec 1992');
  });

  it('uses the dasha input year length (savana) for dates and the visible line', () => {
    const savana = computeVimshottari(
      { moonLongitude: 137.817311, birth: new Date('1979-08-23T18:23:18Z') },
      { yearLength: 'savana' }
    );
    const out = render(NOW, 'UTC', savana);
    expect(out).toContain('360 <span class="font-telugu">రోజులు</span> (days)');
    // spec row 19: savana Venus end 1992-09-22T10:02:15.984Z.
    expect(out).toContain('23 Aug 1979 – 22 Sep 1992');
    expect(out).toMatch(/<option[^>]*value="savana"[^>]*selected=""/);
  });
});
