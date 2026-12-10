import { describe, expect, it } from 'vitest';
import { reference } from './reference';

describe('Swiss Ephemeris reference fixture (R-FIX-1)', () => {
  it('records its provenance', () => {
    expect(reference.meta.swissEphemerisVersion).toBe('2.10.03');
    expect(reference.meta.generator).toBe('scripts/dev/gen_reference.py');
    expect(reference.meta.trimmedFrom).toMatch(/^[0-9a-f]{64}$/);
    expect(reference.meta.trim).toContain('every 4th row');
  });

  it('keeps the first and last rows of the thinned sweeps', () => {
    // Full file: ayanamsa sweep 1900-01-01..2100-01-01 (201 rows), node sweep 1502 rows, last jdUt 2462501.8.
    const aya = reference.ayanamsaSweep1900to2100.rows;
    expect(aya[0][0]).toBe(2415020.5);
    expect(aya[aya.length - 1][0]).toBe(2488069.5);
    const node = reference.nodeSweep2000to2030.rows;
    expect(node[0][0]).toBe(2451544.5);
    expect(node[node.length - 1][0]).toBe(2462501.8);
  });

  it('contains the two kshaya months of 1960-1990', () => {
    expect(reference.kshayaMonths).toEqual([
      { startNewMoonUtc: '1963-11-16T06:50:17.584Z', sunSignAtStart: 6, sunSignAtEnd: 8 },
      { startNewMoonUtc: '1983-01-14T05:07:46.469Z', sunSignAtStart: 8, sunSignAtEnd: 10 },
    ]);
  });
});
