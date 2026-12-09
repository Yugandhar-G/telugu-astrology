import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Never call the real Blob API: every export used by blob-storage.ts is mocked.
const blob = vi.hoisted(() => ({ put: vi.fn(), list: vi.fn(), del: vi.fn() }));
vi.mock('@vercel/blob', () => blob);

import { DELETE, GET } from '@/app/api/drive/charts/route';
import { POST as upload } from '@/app/api/drive/upload-pdf/route';
import { MAX_PDF_BYTES } from '@/lib/validation/upload';
import { BASE, configuredEnv, getRequest, jsonRequest, sessionCookie, setEnv } from './helpers';

const PDF_BYTES = new TextEncoder().encode('%PDF-1.4\n% synthetic\n');

function listed(pathnames: string[]) {
  return {
    blobs: pathnames.map((pathname, i) => ({
      url: `https://synthetic.public.blob.vercel-storage.com/${pathname}`,
      pathname,
      uploadedAt: new Date(Date.UTC(2026, 0, 1 + i)),
      size: 100 + i,
    })),
    hasMore: false,
  };
}

function uploadRequest(
  file: Blob | null,
  opts: { filename?: string; cookie?: string; headers?: Record<string, string> } = {}
): NextRequest {
  const form = new FormData();
  if (file) form.append('pdf', file, 'upload.pdf');
  if (opts.filename !== undefined) form.append('filename', opts.filename);
  const headers: Record<string, string> = { host: 'localhost:3000', ...opts.headers };
  if (opts.cookie) headers.cookie = opts.cookie;
  return new NextRequest(`${BASE}/api/drive/upload-pdf`, { method: 'POST', body: form, headers });
}

function deleteRequest(body: unknown, cookie?: string, headers: Record<string, string> = {}) {
  return jsonRequest('/api/drive/charts', body, { method: 'DELETE', headers: { ...(cookie ? { cookie } : {}), ...headers } });
}

let cookie: string;

beforeEach(async () => {
  configuredEnv();
  cookie = await sessionCookie();
  blob.put.mockReset();
  blob.list.mockReset();
  blob.del.mockReset();
  blob.put.mockImplementation(async (pathname: string) => ({
    url: `https://synthetic.public.blob.vercel-storage.com/${pathname}`,
    pathname,
  }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('drive routes: auth', () => {
  it('return 401 without a cookie', async () => {
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    for (const res of [
      await GET(getRequest('/api/drive/charts')),
      await upload(uploadRequest(pdf, { filename: 'kundali_A.pdf' })),
      await DELETE(deleteRequest({ pathname: 'pdfs/a.pdf' })),
    ]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ success: false, error: 'Unauthorized' });
    }
    expect(blob.put).not.toHaveBeenCalled();
    expect(blob.list).not.toHaveBeenCalled();
    expect(blob.del).not.toHaveBeenCalled();
  });

  it('return 503 when AUTH_SECRET is missing', async () => {
    setEnv({ BLOB_READ_WRITE_TOKEN: 'synthetic-token' });
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    for (const res of [
      await GET(getRequest('/api/drive/charts', { cookie })),
      await upload(uploadRequest(pdf, { cookie })),
      await DELETE(deleteRequest({ pathname: 'pdfs/a.pdf' }, cookie)),
    ]) {
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ success: false, error: 'Authentication is not configured' });
    }
  });

  it('return 503 "Storage is not configured" after auth when the Blob token is missing', async () => {
    configuredEnv({ BLOB_READ_WRITE_TOKEN: '' });
    const res = await GET(getRequest('/api/drive/charts', { cookie }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ success: false, error: 'Storage is not configured' });
  });

  it('reject cross-origin upload and delete with 403', async () => {
    const evil = { origin: 'https://evil.example' };
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    expect((await upload(uploadRequest(pdf, { cookie, headers: evil }))).status).toBe(403);
    expect((await DELETE(deleteRequest({ pathname: 'pdfs/a.pdf' }, cookie, evil))).status).toBe(403);
    expect(blob.put).not.toHaveBeenCalled();
    expect(blob.del).not.toHaveBeenCalled();
  });
});

describe('POST /api/drive/upload-pdf', () => {
  it('stores a valid PDF under an unguessable sanitised pathname', async () => {
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    const res = await upload(uploadRequest(pdf, { cookie, filename: 'kundali_Synthetic Name.pdf' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(blob.put).toHaveBeenCalledTimes(1);
    const [pathname, , options] = blob.put.mock.calls[0];
    expect(pathname).toMatch(/^pdfs\/kundali_Synthetic_Name__[0-9a-f]{32}\.pdf$/);
    expect(options).toMatchObject({
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: 'application/pdf',
      cacheControlMaxAge: 60,
    });
    expect(body).toEqual({
      success: true,
      data: { url: `https://synthetic.public.blob.vercel-storage.com/${pathname}`, pathname },
    });
  });

  it('strips path traversal from the filename', async () => {
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    const res = await upload(uploadRequest(pdf, { cookie, filename: '../../etc/passwd' }));
    expect(res.status).toBe(200);
    expect(blob.put.mock.calls[0][0]).toMatch(/^pdfs\/passwd__[0-9a-f]{32}\.pdf$/);
  });

  it('rejects a file over 4 MiB with 413', async () => {
    const big = new Uint8Array(MAX_PDF_BYTES + 1);
    big.set(PDF_BYTES);
    const res = await upload(uploadRequest(new Blob([big], { type: 'application/pdf' }), { cookie }));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ success: false, error: 'PDF too large (max 4 MB)' });
  });

  it('rejects a declared Content-Length over 4.5 MB before parsing', async () => {
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    const res = await upload(uploadRequest(pdf, { cookie, headers: { 'content-length': '4500001' } }));
    expect(res.status).toBe(413);
  });

  it('caps a body without Content-Length (chunked) at 4.5 MB instead of buffering it whole', async () => {
    // Review round 1 LOW-2: the pre-check only read the header, so a chunked body was parsed in full.
    let pulled = 0;
    const chunk = new Uint8Array(1024 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += chunk.byteLength;
        if (pulled > 50 * 1024 * 1024) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const req = new NextRequest(`${BASE}/api/drive/upload-pdf`, {
      method: 'POST',
      body: stream,
      headers: { host: 'localhost:3000', cookie, 'content-type': 'multipart/form-data; boundary=x' },
      duplex: 'half',
    } as ConstructorParameters<typeof NextRequest>[1]);
    expect(req.headers.get('content-length')).toBeNull();
    const res = await upload(req);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ success: false, error: 'PDF too large (max 4 MB)' });
    expect(pulled).toBeLessThan(8 * 1024 * 1024); // stopped near 4.5 MB, not at 50 MB
    expect(blob.put).not.toHaveBeenCalled();
  });

  it.each([
    ['text/plain type', new Blob([PDF_BYTES], { type: 'text/plain' })],
    ['PNG magic with pdf type', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], { type: 'application/pdf' })],
  ])('rejects %s with 400', async (_label, file) => {
    const res = await upload(uploadRequest(file, { cookie }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ success: false, error: 'File must be a PDF' });
    expect(blob.put).not.toHaveBeenCalled();
  });

  it('rejects a missing file and an over-long filename with 400', async () => {
    const missing = await upload(uploadRequest(null, { cookie, filename: 'a.pdf' }));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ success: false, error: 'Missing PDF file' });
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    const long = await upload(uploadRequest(pdf, { cookie, filename: 'a'.repeat(201) }));
    expect(long.status).toBe(400);
    expect((await long.json()).error).toMatch(/^Invalid filename: /);
  });

  it('hides internal Blob errors behind a generic 500', async () => {
    blob.put.mockRejectedValue(new Error('internal-detail-123'));
    const pdf = new Blob([PDF_BYTES], { type: 'application/pdf' });
    const res = await upload(uploadRequest(pdf, { cookie }));
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('internal-detail-123');
    expect(JSON.parse(text)).toEqual({ success: false, error: 'Failed to upload PDF' });
  });
});

describe('GET /api/drive/charts', () => {
  it('lists PDFs newest first with display names and ISO dates', async () => {
    blob.list.mockResolvedValue(
      listed(['pdfs/kundali_Ravi.pdf', 'pdfs/notes.txt', 'pdfs/kundali_Ravi_Kumar__a1b2c3d4e5f60718293a4b5c6d7e8f90.pdf'])
    );
    const res = await GET(getRequest('/api/drive/charts', { cookie }));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body.data).toEqual([
      {
        url: 'https://synthetic.public.blob.vercel-storage.com/pdfs/kundali_Ravi_Kumar__a1b2c3d4e5f60718293a4b5c6d7e8f90.pdf',
        pathname: 'pdfs/kundali_Ravi_Kumar__a1b2c3d4e5f60718293a4b5c6d7e8f90.pdf',
        name: 'Ravi Kumar',
        uploadedAt: '2026-01-03T00:00:00.000Z',
        size: 102,
      },
      {
        url: 'https://synthetic.public.blob.vercel-storage.com/pdfs/kundali_Ravi.pdf',
        pathname: 'pdfs/kundali_Ravi.pdf',
        name: 'Ravi',
        uploadedAt: '2026-01-01T00:00:00.000Z',
        size: 100,
      },
    ]);
  });

  it('hides internal list errors', async () => {
    blob.list.mockRejectedValue(new Error('internal-detail-123'));
    const res = await GET(getRequest('/api/drive/charts', { cookie }));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('internal-detail-123');
  });
});

describe('DELETE /api/drive/charts', () => {
  it.each([
    [{ url: 'https://x.public.blob.vercel-storage.com/a.png' }],
    [{ pathname: 'pdfs/../x.pdf' }],
    [{ pathname: 'other/x.pdf' }],
  ])('rejects %j with 400 and never calls del', async (body) => {
    blob.list.mockResolvedValue(listed(['pdfs/x.pdf']));
    const res = await DELETE(deleteRequest(body, cookie));
    expect(res.status).toBe(400);
    expect((await res.json()).success).toBe(false);
    expect(blob.del).not.toHaveBeenCalled();
  });

  it('returns 404 for a pathname that is not in the store', async () => {
    blob.list.mockResolvedValue(listed(['pdfs/a.pdf']));
    const res = await DELETE(deleteRequest({ pathname: 'pdfs/b.pdf' }, cookie));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ success: false, error: 'Not found' });
    expect(blob.del).not.toHaveBeenCalled();
  });

  it('deletes using the URL the store returned', async () => {
    blob.list.mockResolvedValue(listed(['pdfs/a.pdf', 'pdfs/kundali_Ravi.pdf']));
    const res = await DELETE(deleteRequest({ pathname: 'pdfs/kundali_Ravi.pdf' }, cookie));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(blob.del).toHaveBeenCalledWith('https://synthetic.public.blob.vercel-storage.com/pdfs/kundali_Ravi.pdf');
  });

  it('hides internal delete errors', async () => {
    blob.list.mockResolvedValue(listed(['pdfs/a.pdf']));
    blob.del.mockRejectedValue(new Error('internal-detail-123'));
    const res = await DELETE(deleteRequest({ pathname: 'pdfs/a.pdf' }, cookie));
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('internal-detail-123');
    expect(JSON.parse(text)).toEqual({ success: false, error: 'Failed to delete PDF' });
  });
});

