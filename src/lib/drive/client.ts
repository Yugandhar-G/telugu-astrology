// Browser-side calls to the /api/drive routes (saved PDFs), with one place that
// turns HTTP statuses into user-facing errors. Client-safe: no server imports.

import { AUTH_MESSAGES } from '@/lib/auth/messages';

export interface SavedPDF {
  url: string;
  pathname: string;
  name: string;
  uploadedAt: string;
  size: number;
}

/** Error from a drive call. `status` 0 means the server could not be reached. */
export class DriveError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveError';
    this.status = status;
  }

  /** The session cookie is missing or expired: retrying cannot help, logging in does. */
  get sessionExpired(): boolean {
    return this.status === 401;
  }
}

export const NETWORK_ERROR = 'Could not reach the server. Check your connection and try again.';

/**
 * Message for a failed drive response. The status decides first, because the
 * server's 401 body ("Unauthorized") is not useful to the owner.
 */
export function driveErrorMessage(status: number, bodyError: string | undefined, fallback: string): string {
  if (status === 401) return AUTH_MESSAGES.sessionExpired.en;
  if (status === 413) return 'PDF too large (max 4 MB)';
  if (status === 503) return bodyError || 'Storage is not configured';
  return bodyError || `${fallback} (HTTP ${status})`;
}

interface DriveBody<T> {
  success?: boolean;
  error?: string;
  data?: T;
}

async function driveFetch<T>(
  input: string,
  init: RequestInit,
  fallback: string,
  fetchImpl: typeof fetch
): Promise<DriveBody<T>> {
  let res: Response;
  try {
    res = await fetchImpl(input, init);
  } catch {
    throw new DriveError(NETWORK_ERROR, 0);
  }
  // The platform can answer with a non-JSON body (e.g. its own 413 page).
  let body: DriveBody<T> | null = null;
  try {
    body = (await res.json()) as DriveBody<T>;
  } catch {
    body = null;
  }
  if (!res.ok || !body?.success) {
    const status = res.ok ? 500 : res.status;
    throw new DriveError(driveErrorMessage(status, body?.error, fallback), status);
  }
  return body;
}

export async function listSavedPdfs(fetchImpl: typeof fetch = fetch): Promise<SavedPDF[]> {
  const body = await driveFetch<SavedPDF[]>('/api/drive/charts', { cache: 'no-store' }, 'Could not load saved charts', fetchImpl);
  return Array.isArray(body.data) ? body.data : [];
}

export async function deleteSavedPdf(pathname: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  await driveFetch(
    '/api/drive/charts',
    { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pathname }) },
    'Delete failed',
    fetchImpl
  );
}

export async function uploadPdf(filename: string, pdfBlob: Blob, fetchImpl: typeof fetch = fetch): Promise<string> {
  const formData = new FormData();
  formData.append('pdf', pdfBlob, filename);
  formData.append('filename', filename);
  const body = await driveFetch<{ url?: string }>(
    '/api/drive/upload-pdf',
    { method: 'POST', body: formData },
    'Failed to upload PDF',
    fetchImpl
  );
  if (!body.data?.url) throw new DriveError('Failed to upload PDF (no URL returned)', 500);
  return body.data.url;
}

/**
 * State of the saved-PDF list. It starts as `loading` and only becomes `ready`
 * (possibly empty) after a successful list response, so a slow or failed
 * request is never shown as "no saved charts".
 */
export type SavedListState =
  | { status: 'loading' }
  | { status: 'ready'; pdfs: SavedPDF[] }
  | { status: 'error'; message: string; sessionExpired: boolean };

export const INITIAL_SAVED_LIST: SavedListState = { status: 'loading' };

export function toErrorState(err: unknown): Extract<SavedListState, { status: 'error' }> {
  if (err instanceof DriveError) return { status: 'error', message: err.message, sessionExpired: err.sessionExpired };
  return { status: 'error', message: err instanceof Error ? err.message : String(err), sessionExpired: false };
}

export async function loadSavedList(fetchImpl: typeof fetch = fetch): Promise<SavedListState> {
  try {
    return { status: 'ready', pdfs: await listSavedPdfs(fetchImpl) };
  } catch (err) {
    return toErrorState(err);
  }
}
