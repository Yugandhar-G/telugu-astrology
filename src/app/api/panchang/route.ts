import { NextRequest, NextResponse } from 'next/server';
import { fetchPanchang } from '@/lib/vedastro/api';
import { transformPanchangResponse } from '@/lib/vedastro/transformers';
import { getTimezoneFromCoords } from '@/lib/utils/timezone';
import { ApiResponse } from '@/types/api';
import { jsonError, parseSearchParams } from '@/lib/validation/http';
import { panchangQuerySchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const query = parseSearchParams(request.nextUrl.searchParams, panchangQuerySchema);
    if (!query.ok) return query.response;
    // `timezone` in the query is accepted and ignored: it is resolved from the coordinates.
    const { date, lat: latitude, lng: longitude } = query.data;

    const timezone = getTimezoneFromCoords(latitude, longitude);

    const response = await fetchPanchang({
      date,
      latitude,
      longitude,
      timezone,
    });

    const transformedData = transformPanchangResponse(
      response,
      date,
      latitude,
      longitude
    );

    return NextResponse.json<ApiResponse<typeof transformedData>>({
      success: true,
      data: transformedData,
    });
  } catch (error) {
    console.error('[panchang]', error);
    return jsonError(500, 'Failed to calculate panchang');
  }
}
