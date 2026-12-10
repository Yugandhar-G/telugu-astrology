import type { NextRequest } from 'next/server';
import { isSameOrigin, requireSession } from '@/lib/auth/guard';
import { deletePDFByPathname, displayNameFromPathname, isBlobConfigured, listPDFs } from '@/lib/blob-storage';
import { jsonError, jsonOk, parseJsonBody } from '@/lib/validation/http';
import { deletePdfSchema } from '@/lib/validation/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireSession(req);
  if (denied) return denied;
  if (!isBlobConfigured()) return jsonError(503, 'Storage is not configured');

  try {
    const pdfs = await listPDFs();
    return jsonOk(
      pdfs.map((b) => ({
        url: b.url,
        pathname: b.pathname,
        name: displayNameFromPathname(b.pathname),
        uploadedAt: b.uploadedAt.toISOString(),
        size: b.size,
      }))
    );
  } catch (err) {
    console.error('[drive/list]', err);
    return jsonError(500, 'Failed to list saved charts');
  }
}

/** Body `{ pathname }`; the blob URL to delete is looked up server-side. */
export async function DELETE(req: NextRequest) {
  const denied = await requireSession(req);
  if (denied) return denied;
  if (!isSameOrigin(req)) return jsonError(403, 'Forbidden');
  if (!isBlobConfigured()) return jsonError(503, 'Storage is not configured');

  const body = await parseJsonBody(req, deletePdfSchema);
  if (!body.ok) return body.response;

  try {
    const outcome = await deletePDFByPathname(body.data.pathname);
    if (outcome === 'not-found') return jsonError(404, 'Not found');
    return jsonOk();
  } catch (err) {
    console.error('[drive/delete]', err);
    return jsonError(500, 'Failed to delete PDF');
  }
}
