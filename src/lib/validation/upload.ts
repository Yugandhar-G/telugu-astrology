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
