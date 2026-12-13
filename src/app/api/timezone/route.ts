import { NextRequest, NextResponse } from 'next/server';
import { getTimezoneFromCoords, resolveTimezoneOffset } from '@/lib/utils/timezone';
import { jsonError, parseSearchParams } from '@/lib/validation/http';
import { timezoneQuerySchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const query = parseSearchParams(request.nextUrl.searchParams, timezoneQuerySchema);
  if (!query.ok) return query.response;
  const { lat, lng } = query.data;

  let timezone: string;
  let offsetHours: number;
  try {
    timezone = getTimezoneFromCoords(lat, lng);
    offsetHours = resolveTimezoneOffset(timezone, new Date());
  } catch (error) {
    console.error('[timezone]', error);
    return jsonError(500, 'Failed to resolve timezone');
  }

  const sign = offsetHours >= 0 ? '+' : '-';
  const abs = Math.abs(offsetHours);
  const hh = String(Math.floor(abs)).padStart(2, '0');
  const mm = String(Math.round((abs - Math.floor(abs)) * 60)).padStart(2, '0');
  const offsetLabel = `UTC${sign}${hh}:${mm}`;

  return NextResponse.json({
    success: true,
    data: { timezone, offsetHours, offsetLabel },
  });
}
