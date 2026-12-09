import { NextResponse } from 'next/server';
import { handleDashaRequest } from '@/lib/dasha-api';
import { jsonError } from '@/lib/validation/http';

// Public calculator route (not in the middleware matcher), like /api/kundali.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  const result = handleDashaRequest(body);
  if (!result.body.success) return jsonError(result.status, result.body.error ?? 'Failed to calculate dasha');
  return NextResponse.json(result.body, { status: result.status });
}
