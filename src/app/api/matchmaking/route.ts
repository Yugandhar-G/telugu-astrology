import { NextRequest, NextResponse } from 'next/server';
import { fetchMatchmaking } from '@/lib/vedastro/api';
import { transformMatchmakingResponse } from '@/lib/vedastro/transformers';
import { ApiResponse } from '@/types/api';
import { KundaliData } from '@/types/astrology';
import { jsonError, parseJsonBody } from '@/lib/validation/http';
import { matchmakingRequestSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request, matchmakingRequestSchema);
    if (!body.ok) return body.response;

    // The schema checks the birth fields the calculation uses and passes the
    // stored chart's other fields (planets, houses, ...) through to the transformer.
    const p1 = body.data.person1Chart as unknown as KundaliData;
    const p2 = body.data.person2Chart as unknown as KundaliData;

    const response = await fetchMatchmaking({
      person1: {
        name: p1.personName,
        birthDate: p1.birthDate,
        birthTime: p1.birthTime,
        latitude: p1.latitude,
        longitude: p1.longitude,
        timezone: p1.timezone,
      },
      person2: {
        name: p2.personName,
        birthDate: p2.birthDate,
        birthTime: p2.birthTime,
        latitude: p2.latitude,
        longitude: p2.longitude,
        timezone: p2.timezone,
      },
    });

    const transformedData = transformMatchmakingResponse(response, p1, p2);

    return NextResponse.json<ApiResponse<typeof transformedData>>({
      success: true,
      data: transformedData,
    });
  } catch (error) {
    console.error('[matchmaking]', error);
    return jsonError(500, 'Failed to calculate matchmaking');
  }
}
