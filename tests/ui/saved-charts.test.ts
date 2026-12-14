// Saved-charts loading state (review round 1 UI F1 / UX N8) and drive error mapping.
// Synthetic responses only; fetch is a local stub, no network.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SavedChartsPage from '@/app/dashboard/saved/page';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import { DriveError, INITIAL_SAVED_LIST, loadSavedList, NETWORK_ERROR, uploadPdf } from '@/lib/drive/client';

const EMPTY_TEXT = 'No saved charts found.';

function stubFetch(respond: () => Promise<Response>): typeof fetch {
  return (() => respond()) as unknown as typeof fetch;
}

function json(status: number, body: unknown): Promise<Response> {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
}

const PDF = {
  url: 'https://blob.example/pdfs/a__0123.pdf',
  pathname: 'pdfs/a__0123.pdf',
  name: 'a',
  uploadedAt: '2026-12-01T10:00:00.000Z',
  size: 2048,
};

describe('saved charts page: no false empty state', () => {
  it('first render shows the loading state, not the empty state', () => {
    const html = renderToStaticMarkup(React.createElement(SavedChartsPage));
    expect(html).toContain(TELUGU_LABELS.common.loading);
    expect(html).not.toContain(EMPTY_TEXT);
  });

  it('starts in loading; only a successful list response yields ready (empty or not)', async () => {
    expect(INITIAL_SAVED_LIST).toEqual({ status: 'loading' });
    expect(await loadSavedList(stubFetch(() => json(200, { success: true, data: [] })))).toEqual({ status: 'ready', pdfs: [] });
    expect(await loadSavedList(stubFetch(() => json(200, { success: true, data: [PDF] })))).toEqual({
      status: 'ready',
      pdfs: [PDF],
    });
  });

  it('a network failure is an error state, never an empty list', async () => {
    const state = await loadSavedList(stubFetch(() => Promise.reject(new TypeError('Failed to fetch'))));
    expect(state).toEqual({ status: 'error', message: NETWORK_ERROR });
  });

  it('failures keep the server text, or a status fallback for non-JSON bodies', async () => {
    expect(await loadSavedList(stubFetch(() => json(503, { success: false, error: 'Storage is not configured' })))).toEqual({
      status: 'error',
      message: 'Storage is not configured',
    });
    const html500 = () => Promise.resolve(new Response('<html>oops</html>', { status: 500 }));
    expect(await loadSavedList(stubFetch(html500))).toEqual({
      status: 'error',
      message: 'Could not load saved charts (HTTP 500)',
    });
  });
});

describe('cloud upload errors', () => {
  const blob = new Blob(['%PDF-1.4 synthetic'], { type: 'application/pdf' });

  it('413 from the platform (non-JSON) says the PDF is too large', async () => {
    const err = await uploadPdf('x.pdf', blob, stubFetch(() => Promise.resolve(new Response('Request Entity Too Large', { status: 413 })))).catch(
      (e: unknown) => e
    );
    expect(err).toBeInstanceOf(DriveError);
    expect((err as DriveError).message).toBe('PDF too large (max 4 MB)');
  });

  it('returns the URL on success', async () => {
    const url = await uploadPdf('x.pdf', blob, stubFetch(() => json(200, { success: true, data: { url: PDF.url } })));
    expect(url).toBe(PDF.url);
  });
});
