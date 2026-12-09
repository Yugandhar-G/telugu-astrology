// Checks for an uploaded PDF (R-SEC-14).

export const MAX_PDF_BYTES = 4 * 1024 * 1024;
/** Vercel rejects request bodies above 4.5 MB; reject earlier with a JSON 413. */
export const MAX_UPLOAD_REQUEST_BYTES = 4_500_000;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export type PdfUploadResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; status: 400 | 413; error: string };

export async function validatePdfUpload(file: File | Blob | null | undefined): Promise<PdfUploadResult> {
  if (!file || file.size === 0) return { ok: false, status: 400, error: 'Missing PDF file' };
  if (file.size > MAX_PDF_BYTES) return { ok: false, status: 413, error: 'PDF too large (max 4 MB)' };
  if (file.type !== 'application/pdf') return { ok: false, status: 400, error: 'File must be a PDF' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!PDF_MAGIC.every((b, i) => bytes[i] === b)) return { ok: false, status: 400, error: 'File must be a PDF' };
  return { ok: true, bytes };
}

/**
 * Reads a request body, stopping as soon as it exceeds `max` bytes, so a body
 * without Content-Length (chunked) cannot make the server buffer it whole.
 * Returns null when the body is larger than `max`.
 */
export async function readBodyLimited(body: ReadableStream<Uint8Array> | null, max: number): Promise<Uint8Array | null> {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
