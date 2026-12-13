/**
 * Rahu kalam, Yamagandam and Gulika kalam tables.
 *
 * The daytime (sunrise to sunset) is divided into 8 equal parts. Each table gives the
 * 0-based part for the weekday, index 0 = Sunday ... 6 = Saturday.
 * Gulika: Sun 7th part, Mon 6th, Tue 5th, Wed 4th, Thu 3rd, Fri 2nd, Sat 1st.
 */
export const RAHU_SEGMENT: readonly number[] = Object.freeze([7, 1, 6, 4, 5, 3, 2]);
export const YAMAGANDA_SEGMENT: readonly number[] = Object.freeze([4, 3, 2, 1, 0, 6, 5]);
export const GULIKA_SEGMENT: readonly number[] = Object.freeze([6, 5, 4, 3, 2, 1, 0]);

export interface KalamWindow {
  start: Date;
  end: Date;
}

/** UTC start/end of the given 0-based eighth of the daytime between sunrise and sunset. */
export function kalamWindow(sunrise: Date, sunset: Date, segment: number): KalamWindow {
  if (!Number.isInteger(segment) || segment < 0 || segment > 7) {
    throw new RangeError(`kalam segment must be an integer 0-7, got ${segment}`);
  }
  const partMs = (sunset.getTime() - sunrise.getTime()) / 8;
  return {
    start: new Date(sunrise.getTime() + segment * partMs),
    end: new Date(sunrise.getTime() + (segment + 1) * partMs),
  };
}
