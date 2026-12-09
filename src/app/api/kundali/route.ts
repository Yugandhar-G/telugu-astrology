import { NextRequest, NextResponse } from 'next/server';
import { fetchKundali } from '@/lib/vedastro/api';
import { transformKundaliResponse } from '@/lib/vedastro/transformers';
import { getTimezoneFromCoords } from '@/lib/utils/timezone';
import { ApiResponse } from '@/types/api';
import { jsonError, parseJsonBody } from '@/lib/validation/http';
import { kundaliRequestSchema } from '@/lib/validation/schemas';
import { dashaForKundali } from '@/lib/dasha-api';

export async function POST(request: NextRequest) {
  try {
    // kundaliRequestSchema includes the optional dashaYearLength / dashaLevels.
    const body = await parseJsonBody(request, kundaliRequestSchema);
    if (!body.ok) return body.response;
    const { name, birthDate, birthTime, birthPlace, latitude: lat, longitude: lng, dashaYearLength, dashaLevels } =
      body.data;

    // Always resolve timezone from the birth coordinates so overseas births
    // (where the user's app default is IST) get the correct Lagnam.
    const resolvedTimezone = getTimezoneFromCoords(lat, lng);

    const response = await fetchKundali({
      name,
      birthDate,
      birthTime,
      latitude: lat,
      longitude: lng,
      timezone: resolvedTimezone,
    });

    const transformedData = transformKundaliResponse(
      response,
      name,
      birthDate,
      birthTime,
      birthPlace,
      lat,
      lng,
      resolvedTimezone
    );
    const dasha = dashaForKundali(transformedData, { dashaYearLength, dashaLevels });
    if (dasha) transformedData.dasha = dasha;

    return NextResponse.json<ApiResponse<typeof transformedData>>({
      success: true,
      data: transformedData,
    });
  } catch (error) {
    console.error('[kundali]', error);
    return jsonError(500, 'Failed to calculate kundali');
  }
}
