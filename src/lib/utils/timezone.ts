import tzlookup from 'tz-lookup';

/** Zone used when no zone is given or an IANA name is not recognised. */
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Resolves IANA timezone name from latitude/longitude.
 * Falls back to 'Asia/Kolkata' on invalid input.
 */
export function getTimezoneFromCoords(latitude: number, longitude: number): string {
    try {
        return tzlookup(latitude, longitude);
    } catch {
        return DEFAULT_TIMEZONE;
    }
}

// Common abbreviations not recognised by Intl, in hours east of UTC. These are fixed offsets:
// 'EST' is always -5 even in July.
const ABBREVIATION_OFFSET_HOURS: Readonly<Record<string, number>> = {
    'IST': 5.5,
    'UTC': 0,
    'GMT': 0,
    'EST': -5,
    'EDT': -4,
    'CST': -6,
    'CDT': -5,
    'MST': -7,
    'MDT': -6,
    'PST': -8,
    'PDT': -7,
    'GST': 4, // Gulf Standard Time
    'AEDT': 11,
    'AEST': 10,
};

/** '±HH:MM', a plain number of hours, or a known abbreviation -> hours; otherwise null. */
function parseFixedOffsetHours(tz: string): number | null {
    const match = tz.match(/^([+-])(\d{1,2}):(\d{2})$/);
    if (match) {
        const sign = match[1] === '-' ? -1 : 1;
        return sign * (parseInt(match[2], 10) + parseInt(match[3], 10) / 60);
    }

    const num = parseFloat(tz);
    if (!isNaN(num) && tz.match(/^-?\d+(\.\d+)?$/)) {
        return num;
    }

    return Object.prototype.hasOwnProperty.call(ABBREVIATION_OFFSET_HOURS, tz) ? ABBREVIATION_OFFSET_HOURS[tz] : null;
}

/**
 * Resolves any timezone identifier to a numeric UTC offset in hours.
 * Supports IANA names (e.g. 'America/New_York'), ±HH:MM strings, and abbreviations.
 * Uses the Intl API for full IANA coverage rather than a hardcoded map.
 *
 * WARNING: `referenceDate` must be a real UTC instant (e.g. `new Date()`); the result is the
 * offset in force at that instant. Do not pass a Date built from local wall-clock fields
 * (`Date.UTC(y, m, d, h, min)`): near a DST transition that is a different instant and gives
 * the wrong offset. To convert local wall time to UTC use `localWallTimeToUtc`.
 */
export function resolveTimezoneOffset(tz: string | undefined, referenceDate?: Date): number {
    if (!tz) return 5.5; // Default IST

    const fixed = parseFixedOffsetHours(tz);
    if (fixed !== null) return fixed;

    // Use Intl API for full IANA timezone resolution
    try {
        const ref = referenceDate || new Date();
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            timeZoneName: 'longOffset',
        });

        const parts = formatter.formatToParts(ref);
        const tzPart = parts.find(p => p.type === 'timeZoneName');

        if (tzPart) {
            // Format is "GMT+HH:MM" or "GMT-HH:MM" or "GMT"
            const offsetStr = tzPart.value;
            if (offsetStr === 'GMT') return 0;
            const offsetMatch = offsetStr.match(/GMT([+-])(\d{1,2}):?(\d{2})?/);
            if (offsetMatch) {
                const sign = offsetMatch[1] === '-' ? -1 : 1;
                const hours = parseInt(offsetMatch[2], 10);
                const minutes = parseInt(offsetMatch[3] || '0', 10);
                return sign * (hours + minutes / 60);
            }
        }
    } catch {
        // Invalid IANA name, fall through to default
    }

    return 5.5; // Fallback to IST
}

// ======================== local wall time <-> UTC ========================

export interface WallTimeFields {
    year: number;
    /** 1-12 */
    month: number;
    day: number;
    hour: number;
    minute: number;
    second?: number;
}

export type WallTimeKind = 'normal' | 'gap' | 'overlap';

export interface WallTimeResolution {
    utc: Date;
    kind: WallTimeKind;
}

type Zone = { type: 'fixed'; offsetMs: number } | { type: 'iana'; formatter: Intl.DateTimeFormat };

const HOUR_MS = 3_600_000;
const PROBE_MS = 36 * HOUR_MS;
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function ianaFormatter(name: string): Intl.DateTimeFormat | null {
    const cached = formatterCache.get(name);
    if (cached) return cached;
    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: name,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        formatterCache.set(name, formatter);
        return formatter;
    } catch {
        return null; // RangeError: not a valid IANA zone
    }
}

/**
 * Same inputs as resolveTimezoneOffset: undefined -> Asia/Kolkata; '±HH:MM', numeric hours and
 * known abbreviations -> fixed offset; IANA names via Intl; unrecognised names -> Asia/Kolkata.
 */
function resolveZone(tz: string | undefined): Zone {
    if (tz) {
        const fixed = parseFixedOffsetHours(tz);
        if (fixed !== null) return { type: 'fixed', offsetMs: Math.round(fixed * HOUR_MS) };
        const formatter = ianaFormatter(tz);
        if (formatter) return { type: 'iana', formatter };
    }
    return { type: 'iana', formatter: ianaFormatter(DEFAULT_TIMEZONE)! };
}

/** Date.UTC that also handles years 0-99 literally (Date.UTC maps them to 1900-1999). */
function utcMs(year: number, month: number, day: number, hour: number, minute: number, second: number): number {
    const d = new Date(Date.UTC(2000, 0, 1, hour, minute, second));
    d.setUTCFullYear(year, month - 1, day);
    return d.getTime();
}

/** Offset (local - UTC) in ms at the instant `ms`, to whole seconds. */
function offsetMsAt(zone: Zone, ms: number): number {
    if (zone.type === 'fixed') return zone.offsetMs;
    const wholeSecondMs = Math.floor(ms / 1000) * 1000;
    const parts = zone.formatter.formatToParts(new Date(wholeSecondMs));
    const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(p => p.type === type)?.value);
    const wall = utcMs(get('year'), get('month'), get('day'), get('hour') % 24, get('minute'), get('second'));
    return wall - wholeSecondMs;
}

/** UTC offset in minutes (local minus UTC, e.g. -240 for EDT) in force at `instant`. */
export function utcOffsetMinutes(tz: string | undefined, instant: Date): number {
    return offsetMsAt(resolveZone(tz), instant.getTime()) / 60_000;
}

/**
 * Converts a local wall-clock time in `tz` to the UTC instant.
 *
 * Policy at DST transitions (same as Python zoneinfo fold=0 and Temporal
 * `disambiguation: 'compatible'`):
 * - gap (the wall time does not exist, clocks jump forward): interpret it with the offset in
 *   force BEFORE the transition, so the result lies after the jump by the gap length.
 *   America/New_York 2024-03-10 02:30 -> 07:30Z (= 03:30 EDT); kind 'gap'.
 * - overlap (the wall time occurs twice, clocks fall back): take the EARLIER occurrence,
 *   i.e. the pre-transition (usually daylight) offset.
 *   Europe/London 2005-10-30 01:30 -> 00:30Z (01:30 BST); kind 'overlap'.
 *
 * Method: offsets are read with Intl (hourCycle h23) at wall-36h, wall+36h and wall-o1 (o1 = the
 * offset at the wall time read as UTC); every candidate u = wall - offset with offset(u) == wall-u
 * is a valid reading. One -> 'normal', two -> 'overlap' (earliest), none -> 'gap'.
 *
 * Fixed-offset inputs ('±HH:MM', numeric hours, abbreviations such as 'IST') never have
 * transitions and always give 'normal'. An unknown zone name falls back to Asia/Kolkata
 * (same fallback as resolveTimezoneOffset).
 */
export function localWallTimeToUtc(fields: WallTimeFields, tz: string | undefined): WallTimeResolution {
    const zone = resolveZone(tz);
    const wall = utcMs(fields.year, fields.month, fields.day, fields.hour, fields.minute, fields.second ?? 0);

    const probes = [wall - PROBE_MS, wall + PROBE_MS, wall - offsetMsAt(zone, wall)];
    const offsets = new Set(probes.map(p => offsetMsAt(zone, p)));
    const valid = [...offsets]
        .map(offset => wall - offset)
        .filter(u => offsetMsAt(zone, u) === wall - u)
        .sort((a, b) => a - b);

    if (valid.length > 0) {
        return { utc: new Date(valid[0]), kind: valid.length > 1 ? 'overlap' : 'normal' };
    }
    return { utc: new Date(wall - offsetMsAt(zone, wall - PROBE_MS)), kind: 'gap' };
}

function parseYmd(ymd: string): { year: number; month: number; day: number } {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
    if (!match) throw new RangeError(`Expected a date in YYYY-MM-DD format, got "${ymd}"`);
    return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/**
 * UTC instant of local midnight (00:00 wall time) of the civil date `ymd` ('YYYY-MM-DD') in `tz`.
 * Same gap/overlap policy as localWallTimeToUtc: where midnight is skipped this is the instant
 * of the transition, i.e. the first instant of that civil day.
 */
export function localMidnightUtc(ymd: string, tz: string | undefined): Date {
    return localWallTimeToUtc({ ...parseYmd(ymd), hour: 0, minute: 0, second: 0 }, tz).utc;
}

/** Civil date ('YYYY-MM-DD') of `instant` in `tz`. */
export function localDateString(instant: Date, tz: string | undefined): string {
    const ms = instant.getTime();
    const local = new Date(ms + offsetMsAt(resolveZone(tz), ms));
    const year = local.getUTCFullYear();
    const pad = (n: number, width = 2) => String(n).padStart(width, '0');
    return `${year < 0 ? '-' : ''}${pad(Math.abs(year), 4)}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

/** Civil date `ymd` ('YYYY-MM-DD') plus `days` calendar days (negative to go back). */
export function addCivilDays(ymd: string, days: number): string {
    const { year, month, day } = parseYmd(ymd);
    const d = new Date(utcMs(year, month, day + days, 0, 0, 0));
    const pad = (n: number, width = 2) => String(n).padStart(width, '0');
    return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Weekday of the civil date `ymd`, 0 = Sunday ... 6 = Saturday (independent of any zone). */
export function civilWeekday(ymd: string): number {
    const { year, month, day } = parseYmd(ymd);
    return new Date(utcMs(year, month, day, 0, 0, 0)).getUTCDay();
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Local wall-clock time of `instant` in `tz` as 'h:mm a' (e.g. '6:34 AM'; seconds are truncated,
 * like date-fns 'h:mm a'). With `withDate` the civil date is appended: '8:46 AM, 10 Dec'.
 * Accepts every zone form localWallTimeToUtc accepts (IANA, '±HH:MM', abbreviations).
 */
export function formatWallClock(instant: Date, tz: string | undefined, withDate = false): string {
    const ms = instant.getTime();
    const local = new Date(Math.floor((ms + offsetMsAt(resolveZone(tz), ms)) / 60_000) * 60_000);
    const hours = local.getUTCHours();
    const minutes = String(local.getUTCMinutes()).padStart(2, '0');
    const clock = `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
    return withDate ? `${clock}, ${local.getUTCDate()} ${MONTH_ABBR[local.getUTCMonth()]}` : clock;
}
