import * as Astronomy from 'astronomy-engine';
import { normalizeDegrees } from './angles';

const RAD_TO_DEG = 180 / Math.PI;

/**
 * True (osculating) lunar ascending node, tropical, true ecliptic of date, degrees [0, 360).
 *
 * Same definition as Swiss Ephemeris SE_TRUE_NODE: the node of the instantaneous Keplerian
 * orbit of the Moon. The geocentric Moon state vector is rotated to the true ecliptic of date,
 * h = r x v is the orbit normal, and the ascending node lies along (h.x, h.y, 0) x z,
 * i.e. at longitude atan2(h.x, -h.y).
 *
 * Measured vs SE 2.10.03 (tests/astro/node.test.ts): max 53.6", mean 10.8" over 2000-2030.
 */
export function trueNodeLongitude(time: Astronomy.AstroTime): number {
  const state = Astronomy.GeoMoonState(time);
  const rotation = Astronomy.Rotation_EQJ_ECT(time);
  const r = Astronomy.RotateVector(rotation, new Astronomy.Vector(state.x, state.y, state.z, time));
  const v = Astronomy.RotateVector(rotation, new Astronomy.Vector(state.vx, state.vy, state.vz, time));
  const hx = r.y * v.z - r.z * v.y;
  const hy = r.z * v.x - r.x * v.z;
  return normalizeDegrees(Math.atan2(hx, -hy) * RAD_TO_DEG);
}

/**
 * Mean lunar ascending node, tropical, degrees [0, 360) (Meeus polynomial, T in Julian
 * centuries of UT from J2000; unchanged from the original implementation, max 15.8" vs SE).
 */
export function meanNodeLongitude(time: Astronomy.AstroTime): number {
  const T = time.ut / 36525.0;
  return normalizeDegrees(125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T / 450000));
}
