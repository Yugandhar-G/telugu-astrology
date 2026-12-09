import { beforeEach, describe, expect, it, vi } from 'vitest';

const blob = vi.hoisted(() => ({ put: vi.fn(), list: vi.fn(), del: vi.fn() }));
vi.mock('@vercel/blob', () => blob);

import { buildPdfPathname, displayNameFromPathname, listPDFs, sanitizeBaseName } from '@/lib/blob-storage';

const HEX = '0123456789abcdef0123456789abcdef';

beforeEach(() => {
  blob.list.mockReset();
});

describe('sanitizeBaseName', () => {
  it.each([
    ['kundali_Synthetic Name.pdf', 'kundali_Synthetic_Name'],
    ['../../etc/passwd', 'passwd'],
    ['..\\..\\evil.PDF', 'evil'],
    ['matchmaking_A_B.pdf', 'matchmaking_A_B'],
    ['  __--weird!!name--__ ', 'weird_name'],
    ['.pdf', 'chart'],
    ['', 'chart'],
    ['?#%', 'chart'],
  ])('%j -> %j', (input, expected) => {
    expect(sanitizeBaseName(input)).toBe(expected);
  });

  it('keeps Telugu letters and combining marks', () => {
    // "రవి కుమార్" (synthetic name): consonants plus vowel signs / virama (\p{M}).
    expect(sanitizeBaseName('kundali_రవి కుమార్.pdf')).toBe('kundali_రవి_కుమార్');
  });

  it('cuts to 80 code points', () => {
    expect(Array.from(sanitizeBaseName('అ'.repeat(200))).length).toBe(80);
  });
});

describe('pathnames', () => {
  it('buildPdfPathname adds the random suffix', () => {
    expect(buildPdfPathname('kundali_Ravi.pdf', () => HEX)).toBe(`pdfs/kundali_Ravi__${HEX}.pdf`);
    expect(buildPdfPathname('x.pdf')).toMatch(/^pdfs\/x__[0-9a-f]{32}\.pdf$/);
  });

  it.each([
    [`pdfs/kundali_Ravi_Kumar__${HEX}.pdf`, 'Ravi Kumar'],
    ['pdfs/kundali_Ravi.pdf', 'Ravi'],
    ['pdfs/kundali_Ravi Kumar.pdf', 'Ravi Kumar'],
    [`pdfs/matchmaking_A_B__${HEX}.pdf`, 'A B'],
    [`pdfs/chart__${HEX}.pdf`, 'chart'],
  ])('displayNameFromPathname(%j) = %j', (pathname, expected) => {
    expect(displayNameFromPathname(pathname)).toBe(expected);
  });
});

describe('listPDFs', () => {
  it('follows the cursor across 2 pages, keeps .pdf only, newest first', async () => {
    const at = (d: number) => new Date(Date.UTC(2026, 0, d));
    blob.list
      .mockResolvedValueOnce({
        blobs: [
          { url: 'u1', pathname: 'pdfs/a.pdf', uploadedAt: at(1), size: 1 },
          { url: 'u2', pathname: 'pdfs/b.png', uploadedAt: at(5), size: 1 },
        ],
        hasMore: true,
        cursor: 'c1',
      })
      .mockResolvedValueOnce({
        blobs: [{ url: 'u3', pathname: 'pdfs/c.pdf', uploadedAt: at(3), size: 1 }],
        hasMore: false,
      });
    const result = await listPDFs();
    expect(blob.list).toHaveBeenNthCalledWith(1, { prefix: 'pdfs/', cursor: undefined });
    expect(blob.list).toHaveBeenNthCalledWith(2, { prefix: 'pdfs/', cursor: 'c1' });
    expect(result.map((b) => b.pathname)).toEqual(['pdfs/c.pdf', 'pdfs/a.pdf']);
  });

  it('stops after 10 pages', async () => {
    blob.list.mockResolvedValue({ blobs: [], hasMore: true, cursor: 'again' });
    await listPDFs();
    expect(blob.list).toHaveBeenCalledTimes(10);
  });
});
