// A sheep's wool: its fleece parted into round locks packed side by side, each bulging out of the body and dark down in
// the partings between, and how a lump of it is sculpted, coloured and tufted (sheep.ts). Smooth, it was a balloon.
import { hash3 } from '../../core/patterns';
import { ellipsoid, IDENTITY, type Part } from '../../entities/models/sdf';
import { taper, v, type P3, type Rig } from './pelt';

/** how far apart its locks stand (m of the sculpt), and how far they bulge */
const LOCK = 0.037, BULGE = 0.0165;
const last = { x: NaN, y: 0, z: 0, high: 0 };
/** How high the fleece stands at a place of it: 1 at the middle of a lock, 0 down in the partings. */
export function locks(x: number, y: number, z: number): number {
  if (x === last.x && y === last.y && z === last.z) return last.high;
  // (the locks lie longer down its sides than along it, and wander)
  const u = x / LOCK + Math.sin(y * 31) * 0.3, w = y / LOCK * 0.86 + Math.sin(z * 27) * 0.3, s = z / LOCK + Math.sin(x * 29 + y * 13) * 0.3;
  const iu = Math.floor(u), iw = Math.floor(w), is = Math.floor(s);
  let one = 9, two = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const gu = iu + a, gw = iw + b, gs = is + c, h = hash3(gu, gw, gs), k = h * 97.3, m = h * 883.1;
    const d = (gu + 0.15 + 0.7 * h - u) ** 2 + (gw + 0.15 + 0.7 * (k - Math.floor(k)) - w) ** 2 + (gs + 0.15 + 0.7 * (m - Math.floor(m)) - s) ** 2;
    if (d < one) { two = one; one = d; } else if (d < two) two = d;
  }
  const part = Math.min(1, (Math.sqrt(two) - Math.sqrt(one)) * 1.9);
  Object.assign(last, { x, y, z });
  return (last.high = Math.sqrt(part) * (1 - 0.35 * one));
}

/** Lumps of fleece that move with a joint of `rig` (`deep`: how much of the locks' bulge shows on it; `stands`: how much of
 *  that on all of it). */
export const fleeceOn = (rig: Rig, stands = 1) => {
  const on = (bone: string, shape: Part['shape'], blend: number, deep: number): Part => {
    const { distance, centre, radius } = shape;
    return { shape: { distance: (x, y, z) => distance(x, y, z) - BULGE * deep * stands * (locks(x, y, z) - 0.4), centre, radius: radius + BULGE }, frame: IDENTITY, blend, bones: [[rig.bone.get(bone)!, 1]] };
  };
  return {
    lump: (bone: string, at: P3, r: P3, blend: number, deep = 1): Part => on(bone, ellipsoid(...at, ...r), blend, deep),
    roll: (bone: string, a: P3, b: P3, ra: number, rb: number, blend: number, deep = 1): Part => on(bone, taper(v(...a), v(...b), ra, rb), blend, deep),
  };
};
