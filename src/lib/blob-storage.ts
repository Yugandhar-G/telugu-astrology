// Vercel Blob storage for saved chart PDFs (server only).
//
// Blobs stay public (spec D7): the existing store's support for private blobs
// cannot be verified, and the saved page opens blob URLs directly. New
// pathnames carry 128 random bits so URLs cannot be guessed from a name.
// Residual risks (README "Public access and saved PDFs"): anyone holding a URL can read that
// PDF; legacy blobs keep guessable names; the CDN may serve a deleted legacy
// blob until its cache expires.

import { randomBytes } from 'node:crypto';
import { del, list, put } from '@vercel/blob';

export const PDF_PREFIX = 'pdfs/';
const MAX_BASE_CODE_POINTS = 80;
const MAX_LIST_PAGES = 10;
/** Short CDN cache so a deleted blob stops being served quickly (SDK minimum is 60 s). */
const PDF_CACHE_MAX_AGE_SECONDS = 60;

export interface StoredPdf {
  url: string;
  pathname: string;
  uploadedAt: Date;
  size: number;
}

export function isBlobConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN);
}

export function randomHex32(): string {
  return randomBytes(16).toString('hex');
}

/**
 * Client filename -> safe base name: last path segment, no `.pdf`, NFC,
 * letters/marks/digits/`_`/`-` only (Telugu is kept), at most 80 code points.
 */
export function sanitizeBaseName(filename: string): string {
  const lastSegment = filename.split(/[/\\]/).pop() ?? '';
  const cleaned = lastSegment
    .replace(/\.pdf$/i, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '');
  const cut = Array.from(cleaned).slice(0, MAX_BASE_CODE_POINTS).join('').replace(/[_-]+$/g, '');
  return cut || 'chart';
}

export function buildPdfPathname(filename: string, rand: () => string = randomHex32): string {
  return `${PDF_PREFIX}${sanitizeBaseName(filename)}__${rand()}.pdf`;
}

/** Human name for the saved list; handles new (`__<hex>`) and legacy pathnames. */
export function displayNameFromPathname(pathname: string): string {
  const basename = pathname.startsWith(PDF_PREFIX) ? pathname.slice(PDF_PREFIX.length) : pathname;
  const name = basename
    .replace(/\.pdf$/i, '')
    .replace(/__[0-9a-f]{32}$/, '')
    .replace(/^(kundali|matchmaking)_/, '')
    .replace(/_/g, ' ')
    .trim();
  return name || basename;
}

export async function uploadPDF(filename: string, bytes: Uint8Array): Promise<{ url: string; pathname: string }> {
  const blob = await put(buildPdfPathname(filename), Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), {
    access: 'public',
    contentType: 'application/pdf',
    addRandomSuffix: false,
    allowOverwrite: false,
    cacheControlMaxAge: PDF_CACHE_MAX_AGE_SECONDS,
  });
  return { url: blob.url, pathname: blob.pathname };
}

/** All blobs under pdfs/, following the cursor (at most 10 pages). */
async function listPdfPrefix(): Promise<StoredPdf[]> {
  const out: StoredPdf[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_LIST_PAGES; page++) {
    const result = await list({ prefix: PDF_PREFIX, cursor });
    for (const b of result.blobs) out.push({ url: b.url, pathname: b.pathname, uploadedAt: b.uploadedAt, size: b.size });
    if (!result.hasMore || !result.cursor) break;
    cursor = result.cursor;
  }
  return out;
}

/** Saved PDFs, newest first. */
export async function listPDFs(): Promise<StoredPdf[]> {
  const blobs = await listPdfPrefix();
  return blobs
    .filter((b) => b.pathname.endsWith('.pdf'))
    .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
}

/**
 * Deletes by exact pathname. The URL passed to `del` is the one the store
 * returned for that pathname, never a client-supplied value (spec D8).
 */
export async function deletePDFByPathname(pathname: string): Promise<'deleted' | 'not-found'> {
  const match = (await listPdfPrefix()).find((b) => b.pathname === pathname);
  if (!match) return 'not-found';
  await del(match.url);
  return 'deleted';
}
