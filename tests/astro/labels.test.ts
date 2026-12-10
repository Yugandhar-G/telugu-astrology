import { describe, expect, it } from 'vitest';
import { NAKSHATRAS, SAMVATSARAS_TE } from '@/lib/astro/names';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import { DASHA_YEAR_LENGTH_ENGLISH } from '@/lib/dasha-display';
import { findNakshatraByName, NAKSHATRA_DATA } from '@/lib/constants/nakshatra-data';
import { translateToTelugu } from '@/lib/constants/telugu-labels';

// Telugu spelling మృగశిర is the one already used in telugu-labels.ts and nakshatra-data.ts.
describe('nakshatra Telugu labels (Mrigashira fix)', () => {
  it('translates both spellings of Mrigashira', () => {
    expect(translateToTelugu('Mrigashira')).toBe('మృగశిర');
    expect(translateToTelugu('Mrigashirsha')).toBe('మృగశిర');
  });

  it('keeps the API spelling unchanged', () => {
    expect(NAKSHATRAS).toHaveLength(27);
    expect(NAKSHATRAS[4]).toBe('Mrigashira');
  });

  it.each(NAKSHATRAS.map((n, i) => [n, i] as const))('%s translates to Telugu and resolves in nakshatra-data', (name, index) => {
    const te = translateToTelugu(name);
    expect(te).not.toBe(name);
    expect(te).toMatch(/[\u0C00-\u0C7F]/); // Telugu block
    // nakshatra-data is ordered Ashwini..Revati like NAKSHATRAS; the name lookup must hit the same entry.
    expect(findNakshatraByName(name)).toBe(NAKSHATRA_DATA[index]);
  });
});

// Review round 1 UX N6: spellings follow the Sanskrit names (Dhatri, Pramadi, Parthiva use
// ద / థ, not ధ). ఆంగీరస (Angirasa, long a) and పరాభవ are the standard forms and stay.
describe('samvatsara Telugu names', () => {
  it('has 60 names with the corrected spellings at their cycle positions', () => {
    expect(SAMVATSARAS_TE).toHaveLength(60);
    expect(new Set(SAMVATSARAS_TE).size).toBe(60);
    expect(SAMVATSARAS_TE[5]).toBe('ఆంగీరస');
    expect(SAMVATSARAS_TE[9]).toBe('ధాత');
    expect(SAMVATSARAS_TE[12]).toBe('ప్రమాది');
    expect(SAMVATSARAS_TE[18]).toBe('పార్థివ');
    expect(SAMVATSARAS_TE[39]).toBe('పరాభవ');
  });
});

describe('dasha year-length option labels', () => {
  it('Telugu and English name the same year for every option', () => {
    const te = TELUGU_LABELS.dasha.yearLengths;
    expect(te.julian).toContain('జూలియన్');
    expect(DASHA_YEAR_LENGTH_ENGLISH.julian).toContain('Julian');
    expect(te.gregorian).toContain('గ్రెగోరియన్');
    expect(te.sidereal).toContain('నక్షత్ర');
    expect(te.savana).toContain('సావన');
    for (const key of ['julian', 'gregorian', 'sidereal', 'savana'] as const) {
      const days = DASHA_YEAR_LENGTH_ENGLISH[key].match(/[\d.]+ days/)![0].replace(' days', '');
      expect(te[key]).toContain(`(${days} రోజులు)`);
    }
  });
});
