import type { NextRequest } from 'next/server';
import { isSameOrigin, requireSession } from '@/lib/auth/guard';
import { isBlobConfigured, uploadPDF } from '@/lib/blob-storage';
import { jsonError, jsonOk, parseWith } from '@/lib/validation/http';
import { uploadFieldsSchema } from '@/lib/validation/schemas';
import { MAX_UPLOAD_REQUEST_BYTES, validatePdfUpload } from '@/lib/validation/upload';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const denied = await requireSession(req);
  if (denied) return denied;
  if (!isSameOrigin(req)) return jsonError(403, 'Forbidden');
  if (!isBlobConfigured()) return jsonError(503, 'Storage is not configured');

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > MAX_UPLOAD_REQUEST_BYTES) return jsonError(413, 'PDF too large (max 4 MB)');

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError(400, 'Invalid form data');
  }

  const fields = parseWith({ filename: form.get('filename') ?? undefined }, uploadFieldsSchema);
  if (!fields.ok) return fields.response;

  const file = form.get('pdf');
  const checked = await validatePdfUpload(typeof file === 'string' ? null : file);
  if (!checked.ok) return jsonError(checked.status, checked.error);

  try {
    const stored = await uploadPDF(fields.data.filename || 'chart.pdf', checked.bytes);
    return jsonOk(stored);
  } catch (err) {
    console.error('[drive/upload]', err);
    return jsonError(500, 'Failed to upload PDF');
  }
}
