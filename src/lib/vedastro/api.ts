import {
  PanchangRequest,
  KundaliRequest,
  MatchmakingRequest,
} from './types';
import {
  VedAstroPanchangResponse,
  VedAstroKundaliResponse,
  VedAstroMatchmakingResponse,
} from '@/types/api';
import { calculatePanchang, calculateKundali, calculateMatchmaking } from '../vedic-math';
import { getTimezoneFromCoords, localWallTimeToUtc } from '../utils/timezone';

/**
 * Local wall time at a place -> UTC instant. The IANA zone is derived from the coordinates;
 * DST gaps/overlaps follow the localWallTimeToUtc policy (gap: pre-transition offset,
 * overlap: earlier occurrence).
 */
function wallTimeToUtc(dateStr: string, timeStr: string, latitude: number, longitude: number): { date: Date; tz: string } {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute, second = 0] = timeStr.split(':').map(Number);
  const tz = getTimezoneFromCoords(latitude, longitude);
  return { date: localWallTimeToUtc({ year, month, day, hour, minute, second }, tz).utc, tz };
}

export async function fetchPanchang(
  request: PanchangRequest
): Promise<VedAstroPanchangResponse> {
  // Always derive timezone from coordinates so the calculation is correct
  // for any location worldwide, regardless of what the client passed.
  // Evaluated at local noon (12:00 wall time).
  const { date, tz: resolvedTz } = wallTimeToUtc(request.date, '12:00', request.latitude, request.longitude);

  const result = calculatePanchang(date, {
    latitude: request.latitude,
    longitude: request.longitude,
    timezone: resolvedTz,
  });

  return {
    tithi: result.tithi,
    nakshatra: result.nakshatra,
    yoga: result.yoga,
    karana: result.karana,
    vara: result.vara,
    masa: result.masa,
    teluguMasa: result.teluguMasa,
    samvatsara: result.samvatsara,
    paksha: result.paksha,
    sunrise: result.sunrise,
    sunset: result.sunset,
    rahuKalam: result.rahuKalam,
    yamagandam: result.yamagandam,
    gulikaKalam: result.gulikaKalam,
    abhijitMuhurtham: result.abhijitMuhurtham,
  };
}

export async function fetchKundali(
  request: KundaliRequest
): Promise<VedAstroKundaliResponse> {
  // Derive the IANA timezone from the birth location itself. Using the user's
  // app default (e.g. IST) for an overseas birth produces a wrong UTC instant
  // and a wrong Lagnam. The historic/DST offset in force at the birth moment
  // is resolved from the local wall time by localWallTimeToUtc.
  const { date, tz: resolvedTz } = wallTimeToUtc(request.birthDate, request.birthTime, request.latitude, request.longitude);

  const result = calculateKundali(date, {
    latitude: request.latitude,
    longitude: request.longitude,
    timezone: resolvedTz,
  });

  return { ...result, birthUtc: date.toISOString() };
}

export async function fetchMatchmaking(
  request: MatchmakingRequest
): Promise<VedAstroMatchmakingResponse> {
  const buildDate = (person: { birthDate: string; birthTime: string; latitude: number; longitude: number }) =>
    wallTimeToUtc(person.birthDate, person.birthTime, person.latitude, person.longitude);

  const p1 = buildDate(request.person1);
  const p2 = buildDate(request.person2);

  const kundali1 = calculateKundali(p1.date, {
    latitude: request.person1.latitude,
    longitude: request.person1.longitude,
    timezone: p1.tz,
  });

  const kundali2 = calculateKundali(p2.date, {
    latitude: request.person2.latitude,
    longitude: request.person2.longitude,
    timezone: p2.tz,
  });

  const moon1 = kundali1.planets.find(p => p.name === 'Moon');
  const moon2 = kundali2.planets.find(p => p.name === 'Moon');

  if (!moon1 || !moon2) {
    throw new Error('Could not calculate Moon positions');
  }

  const matchResult = calculateMatchmaking(moon1.longitude, moon2.longitude);

  return {
    gunaScore: matchResult.totalScore,
    maxGunas: matchResult.maxScore,
    compatibility: matchResult.compatibility,
    manglik: {
      person1: kundali1.isManglik,
      person2: kundali2.isManglik,
      compatible: !(kundali1.isManglik !== kundali2.isManglik),
    },
    details: {
      varna: matchResult.varna.score,
      vashya: matchResult.vashya.score,
      tara: matchResult.tara.score,
      yoni: matchResult.yoni.score,
      grahaMaitri: matchResult.grahaMaitri.score,
      gana: matchResult.gana.score,
      bhakoot: matchResult.bhakoot.score,
      nadi: matchResult.nadi.score,
    },
    recommendation: matchResult.recommendation,
  };
}
