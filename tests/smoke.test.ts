import { describe, expect, it } from 'vitest';
import { getTimezoneFromCoords } from '@/lib/utils/timezone';

// Smoke test: proves vitest runs in node and that the `@/` alias resolves to ./src.
describe('test harness smoke', () => {
  it('resolves Hyderabad (17.385 N, 78.4867 E) to Asia/Kolkata', () => {
    expect(getTimezoneFromCoords(17.385, 78.4867)).toBe('Asia/Kolkata');
  });

  it('performs a real lookup, not just the Asia/Kolkata fallback', () => {
    // New York City (40.7128 N, 74.006 W) is in the America/New_York IANA zone.
    expect(getTimezoneFromCoords(40.7128, -74.006)).toBe('America/New_York');
  });
});
