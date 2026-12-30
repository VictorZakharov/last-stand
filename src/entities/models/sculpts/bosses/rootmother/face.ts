// The Rootmother's face as a signed distance field, in millimetres of a person's head: an old, stern woman's, sculpted
// from people's measures (the skull and the face's front from measured sections, the nose, lips, lids and brow melted
// on). Frame: y up from the chin's underside, z forward from the ears, x to her left. Her head (head.ts) is this at a
// giant's size, its cheeks, mouth and chin fuller. Pure maths.
import { clamp, lerp } from '../../../../../util';

/** eyeball centre (the left one; the right mirrors it) and radius, mm */
export const EYE = { x: 32, y: 114, z: 71, r: 12 };
/** how much shorter her face is below the eyes than the field is sculpted, and her mouth's width (1 as sculpted) */
export const LONG = 0.95;
export const MOUTH_WIDE = 1.3;

/** The front of the face as one smooth surface: at each height (mm) its depth at the middle, its half-width, the depth
 *  where it is widest, and how square it is across and how its sides run back (2 an ellipse, more a flatter front). */
const FRONT = {
  y: [-2, 8, 18, 30, 45, 60, 75, 90, 100, 110, 120, 132, 145, 160, 175, 190, 205],
  front: [93, 99, 100, 101, 102.5, 102.5, 101, 98, 95.6, 93.7, 94.4, 95.5, 94.5, 93, 90, 85, 69],
  half: [18, 30, 42, 50, 55, 58, 62, 65.5, 67, 67, 66.2, 65.2, 65.1, 65.1, 63, 58, 50],
  side: [60, 48.6, 38.1, 29, 21.3, 15.5, 11.8, 10.4, 10.1, 10.7, 11.8, 11.7, 10, 6.3, 1, -4, -14],
  p: [2.5, 2.6, 2.6, 2.45, 2.2, 1.98, 1.84, 1.8, 1.86, 2.02, 2.25, 2.45, 2.44, 2.39, 2.4, 2.2, 2.2],
  pz: [1.2, 1.3, 1.5, 1.75, 1.95, 2.1, 2.3, 2.45, 2.55, 2.65, 2.75, 2.75, 2.65, 2.5, 2.4, 2.2, 2.2],
};
/** the neck's column under the jaw: half its width and half its depth (mm) */
const NECK = { wide: 42, deep: 43, back: -8 };
/** the lids, all but shut: the opening's half height and half width (mm) */
const LIDS = { open: 0.1, wide: 15, fold: 0.8, soft: 1.5 };
/** the nose: its tip's height and depth, its root's depth (mm) */
const NOSE = { long: 53, tipY: 75, tipZ: 90 + 22 * 1.42, root: 94, tip: 1.5, bridge: 6.6, wing: 15.5 };

/** a smooth curve through knots (cubic Hermite, tangents from the neighbours), flat beyond the ends */
function knots(ys: number[], vs: number[], y: number): number {
  const n = ys.length;
  if (y <= ys[0]) return vs[0];
  if (y >= ys[n - 1]) return vs[n - 1];
  let k = 0;
  while (y > ys[k + 1]) k++;
  const h = ys[k + 1] - ys[k], t = (y - ys[k]) / h;
  const slope = (i: number): number => (i <= 0 || i >= n - 1 ? 0
    : ((vs[i + 1] - vs[i]) / (ys[i + 1] - ys[i]) + (vs[i] - vs[i - 1]) / (ys[i] - ys[i - 1])) / 2);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + t) * h * slope(k) + (-2 * t3 + 3 * t2) * vs[k + 1]
    + (t3 - t2) * h * slope(k + 1);
}

/** How far off the face's front (`FRONT`) a point is: its section at this height, a short taper behind the widest
 *  point (inside the skull), the jaw's underside below it and its top inside the skull. */
function frontOff(ax: number, y: number, z: number): number {
  const at = (of: number[]): number => knots(FRONT.y, of, y);
  const wide = at(FRONT.half), mid = at(FRONT.side), p = at(FRONT.p);
  const deep = z > mid ? Math.max(4, at(FRONT.front) - mid) : 30;
  const q = z > mid ? at(FRONT.pz) : p;
  const u = ax / wide, v = Math.abs(z - mid) / deep;
  // (round where the front meets the back: with q under 2 it turned infinitely sharply there, a crease)
  const soft = 0.0144, vv = v * v + soft, vq = Math.pow(vv, q / 2) - Math.pow(soft, q / 2);
  const up = Math.pow(u, p), f = up + vq - 1;
  let d: number;
  if (u + v < 1e-6) d = -Math.min(wide, deep);
  else {
    // (over its gradient: a distance near the surface)
    const gx = u > 0 ? p * up / u / wide : 0, gz = q * v * Math.pow(vv, q / 2 - 1) / deep;
    d = f / Math.max(1e-6, Math.hypot(gx, gz));
  }
  const slant = 0.3;
  const under = (1 + (100 - z) * slant - y) / Math.hypot(1, slant);
  return smax(smax(d, under, 6), y - FRONT.y[FRONT.y.length - 1], 10);
}

// --- distances (approximate, good near the surface)

/** an ellipsoid at (cx, cy, cz) */
function ell(
  x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number,
): number {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
/** a capsule from a (radius ra) to b (radius rb) */
function seg(
  x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number,
  rb: number,
): number {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  const ex = px - dx * h, ey = py - dy * h, ez = pz - dz * h;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * h);
}
/** an ellipsoid at (0, cy, cz) tilted by `a` (radians, its top towards +z) about the x axis */
function tilted(
  x: number, y: number, z: number, cy: number, cz: number, rx: number, ry: number, rz: number, a: number,
): number {
  const dy = y - cy, dz = z - cz, c = Math.cos(a), s = Math.sin(a);
  return ell(x, cy + dy * c - dz * s, cz + dy * s + dz * c, 0, cy, cz, rx, ry, rz);
}
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);
const sm = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** The neck's column, from inside the head down past the chin, drawn in at its foot (her neck's roots take over). */
function neckColumn(ax: number, y: number, z: number): number {
  const dz = z - NECK.back, c = dz / (Math.hypot(ax, dz) || 1);
  const foot = lerp(-36, -12, ((1 - c) / 2) ** 0.7);
  const k = 1 - 0.35 * sm(foot - 12, foot - 32, y), kx = k * (1 - 0.1 * sm(20, 60, y));
  const m = Math.min(NECK.wide * kx, NECK.deep * k);
  return Math.max((Math.hypot(ax / (NECK.wide * kx), dz / (NECK.deep * k)) - 1) * m, y - 70, foot - 32 - y);
}

/** How far outside the eye's opening a point is (mm; `xe` towards the ear from the pupil, `ye` up). */
function opening(xe: number, ye: number): number {
  const t = (xe + 0.5) / LIDS.wide, u = clamp(t, -1, 1), w = 1 - u * u;
  const top = LIDS.open * Math.pow(w, 0.72) * (1 - 0.22 * u) + 0.2;
  const bottom = -LIDS.open * Math.pow(w, 0.95) * (1 + 0.18 * u) - 0.4;
  return Math.max(ye - top, bottom - ye, (Math.abs(t) - 1) * LIDS.wide);
}

/** A lip: a roll along the curve of the teeth (its centre `yc` high and `zc` forward at the middle, falling back
 *  towards the corners at `half` mm), `r` thick at the middle and thinning to the corners. */
function lip(
  ax: number, y: number, z: number, yc: number, zc: number, half: number, r: number, droop: number,
): number {
  const xq = Math.min(ax, half), k = xq / half;
  const qy = yc - droop * k * k, qz = zc - xq * xq / 62;
  const rr = r * Math.pow(Math.max(0, 1 - k * k), 0.9) + 0.9;
  return Math.hypot(ax - xq, y - qy, z - qz) - rr;
}

/** the mouth's line (the lips' meeting), mm up from the chin at `ax` from the middle */
export const mouthY = (ax: number): number => 45.3 - 0.0045 * ax * ax;

/** How far (x, y, z) mm is off her face's skin (less than 0 inside). */
export function faceOff(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  // (the face below the eyes a little shorter)
  const yl = y < EYE.y ? EYE.y - (EYE.y - y) / LONG : y;
  // the skull, narrower towards the temples; the face's front; the skull's base down into the neck, and its back
  let d = ell(ax * (1 + 3 / 76 * sm(-20, 60, z)), y, z, 0, 146, -11.7, 76, 82, 96);
  d = smin(d, frontOff(ax, yl, z), 14);
  d = smin(d, ell(ax, y, z, 0, 76, -24, 52, 44, 60), 30);
  d = smin(d, ell(ax, y, z, 0, 124, -36, 60, 46, 78), 24);
  // the jaw: from the chin back to its angle, up from there to the ear, and the floor between its sides
  d = smin(d, seg(ax, yl, z, 11, 9, 76.8, 33, 30, 4, 12, 10), 18);
  d = smin(d, seg(ax, yl, z, 30, 30, 6, 46, 80, 2, 9, 7.5), 12);
  d = smin(d, ell(ax, yl, z, 0, 28, 24, 44, 18, 44), 12);
  d = smin(d, neckColumn(ax, y, z), 12);
  // (nothing below reaches this far back)
  if (z < 25) return d;
  // the brow's ridge, heavier in the middle; the cheekbones; the chin
  d = smin(d, seg(ax, y, z, 0, 135.7, 94.4, 42, 133.5, 81.1, 8.64, 5.5), 18);
  d = smin(d, ell(ax, yl, z, 50, 101, 57, 17.25, 11, 16), 10);
  d = smin(d, ell(ax, yl, z, 0, 13, 83.8, 13, 15, 15), 8);
  if (ax < 40 && yl > 28 && yl < 62) {
    // (the lips joined sharply, so the line between them stays a crease, then melted into the face)
    const across = ax / MOUTH_WIDE, meet = mouthY(0);
    const lips = Math.min(lip(across, yl, z, meet + 2.88, 99.3, 22.5, 2.28, 3),
      lip(across, yl, z, meet - 3.48, 97, 20.5, 2.88, 1.8));
    d = smin(d, lips, 4.5);
  }
  if (Math.abs(ax - EYE.x) < 32 && y > 85 && y < 150) d = eyes(d, ax, y, z);
  if (ax < 30 && y > 55 && y < 146) d = nose(d, ax, y, z);
  return d;
}

/** The skin `d` off with her eye's socket dug under the brow, and the lids riding on the eyeball in it. */
function eyes(d: number, ax: number, y: number, z: number): number {
  d = smax(d, -ell(ax, y, z, EYE.x, 117, 79, 16, 11.5, 12), 12);
  const ex = ax - EYE.x, ey = y - EYE.y, ez = z - EYE.z;
  const ball = Math.sqrt(ex * ex + ey * ey + ez * ez);
  const below = sm(-2, -8, ey);
  const off = opening(ex, ey);
  // (a fold thickening upwards from the lash line, over the eye's width)
  const fold = ey > -2 ? LIDS.fold * sm(0.4, 7, off) * sm(-2, 3, ey) * sm(20, 12, Math.abs(ex + 0.5)) : 0;
  const lids = smax(ball - (EYE.r + 1.9 - 0.8 * below + fold), -off, 0.9);
  d = smin(d, lids, 2.5 + LIDS.soft * below);
  return Math.min(d, ball - (EYE.r - 0.35));
}

/** The skin `d` off with her nose on it: a ridge from between the eyes to the tip over a body widening to the
 *  nostrils, the round tip, and the nostrils' wings. */
function nose(d: number, ax: number, y: number, z: number): number {
  const { long, tipY, tipZ, root, tip, bridge, wing } = NOSE;
  const tilt = Math.atan2(tipZ - root, 124 - tipY);
  d = smin(d, tilted(ax, y, z, (124 + tipY) / 2 + 2, (root + tipZ) / 2 - 1.5, bridge, long / 2 + 3, 4.6, tilt), 8);
  d = smin(d, tilted(ax, y, z, lerp(124, tipY, 0.64), lerp(root, tipZ, 0.64) - 8, 10, long * 0.42, 7.5, tilt), 7);
  d = smin(d, ell(ax, y, z, 0, tipY, tipZ - 7 - 1.5 * (tip - 1), 9 * tip, 7.5 * tip, 8.5 * tip), 4);
  return smin(d, ell(ax, y, z, wing, tipY - 3, tipZ - 18, 6.8, 6, 8), 3.5);
}
