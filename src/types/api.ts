/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PanchangSegment } from './astrology';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface VedAstroPanchangResponse {
  tithi?: string;
  nakshatra?: string;
  yoga?: string;
  karana?: string;
  vara?: string;
  masa?: string;
  paksha?: string;
  rahuKalam?: { start?: string; end?: string };
  yamagandam?: { start?: string; end?: string };
  gulikaKalam?: { start?: string; end?: string };
  abhijitMuhurtham?: { start?: string; end?: string };
  sunrise?: string;
  sunset?: string;
  teluguMasa?: string;
  samvatsara?: string;
  // Added with the sunrise-based panchang (all optional for older clients/caches).
  /** IANA zone the times are expressed in. */
  timezone?: string;
  /** ISO-8601 UTC instants; null when the event does not happen that civil day. */
  sunriseUtc?: string | null;
  sunsetUtc?: string | null;
  nextSunriseUtc?: string | null;
  /** True when the Sun does not rise that day and elements are read at 06:00 local. */
  sunriseFallback?: boolean;
  /** 0 = Chaitra ... 11 = Phalguna. */
  masaIndex?: number;
  isAdhika?: boolean;
  isNija?: boolean;
  /** Telugu name of the month absorbed into a kshaya month, else null. */
  kshayaMasa?: string | null;
  /** 0-59, 0 = Prabhava. */
  samvatsaraIndex?: number;
  tithiSegments?: PanchangSegment[];
  nakshatraSegments?: PanchangSegment[];
  yogaSegments?: PanchangSegment[];
  karanaSegments?: PanchangSegment[];
  [key: string]: any;
}

export interface VedAstroKundaliResponse {
  planets?: Array<{
    name?: string;
    longitude?: number;
    latitude?: number;
    sign?: string;
    signCode?: string;
    house?: number;
    nakshatra?: string | { name: string; lord: string; padam: number };
    [key: string]: any;
  }>;
  houses?: Array<{
    number?: number;
    sign?: string;
    lord?: string;
    [key: string]: any;
  }>;
  lagna?: string;
  lagnaLord?: string;
  moonSign?: string;
  sunSign?: string;
  isManglik?: boolean;
  nodeType?: string;
  /** ISO-8601 UTC birth instant passed to calculateKundali. */
  birthUtc?: string;
  [key: string]: any;
}

export interface VedAstroMatchmakingResponse {
  gunaScore?: number;
  maxGunas?: number;
  compatibility?: number;
  manglik?: {
    person1?: boolean;
    person2?: boolean;
    compatible?: boolean;
  };
  details?: {
    varna?: number;
    vashya?: number;
    tara?: number;
    yoni?: number;
    grahaMaitri?: number;
    gana?: number;
    bhakoot?: number;
    nadi?: number;
  };
  recommendation?: string;
  [key: string]: any;
}
