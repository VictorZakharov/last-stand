// The Barkhide Hulk's head (m, its head joint's space, +z ahead): a broad burl of old wood, two brows each a bough of
// roots twisted together over small round eyes, a sawn-off branch for a nose, a mouth turned down at its corners between
// a drooping moustache and a great beard of hanging moss.
import type { Geometry, Vec3Tuple } from '../../../../engine/api/index.ts';
import { mulberry } from '../../../../util';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { braid } from '../../form/braid';
import { eyeball, eyeParts } from '../../form/eyes';
import { toned } from '../../form/fungi';
import { locks, type Lock } from '../../form/locks';
import { mixed } from '../../form/robes';
import { lid, socket, type EyeSeat } from '../../form/sockets';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { lathe } from '../../shapes';
import { BEARD_ROOT, BEARD_TIPS, DARK, INSIDE, PALE, SAWN, WOOD, WORN } from './tones';

const EYE: EyeSeat = { at: [0.07, 0.088, 0.121], r: 0.0245, turn: [0, 0.14, 0] };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 1.12, pupil: 0.26, parts: eyeParts([0.42, 0.6, 0.02], 0.7, [0.06, 0.09, 0.01]),
}).rotateY(0.06).translate(...EYE.at);

export function headOf(form: BodyForm, j: Joints): void {
  form.on(j.head, WOOD).hide(ellipsoid(0, 0.112, -0.005, 0.165, 0.136, 0.14), 0.03)
    .hide(ellipsoid(0, -0.02, 0.055, 0.128, 0.085, 0.085), 0.04)
    // the nose's root
    .in(PALE).hide(strand([[0, 0.12, 0.13], [0, 0.074, 0.155]], [0.024, 0.041]), 0.018);
  form.pair(j.head, j.head, (b) => faceSide(b), WOOD);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  // the cheek, a knot at the temple in two rings
  b.in(PALE).hide(ellipsoid(0.108, 0.03, 0.085, 0.048, 0.036, 0.046), 0.018);
  b.in(WOOD).hide(ellipsoid(0.142, 0.08, 0.0, 0.034, 0.066, 0.058), 0.045);
  for (const [r, thick, tone] of [[0.031, 0.0095, PALE], [0.013, 0.008, WOOD]] as const) {
    const ring = Array.from({ length: 13 }, (_, i): Vec3Tuple => {
      const round = (i / 12) * Math.PI * 2;
      return [0.171 - r * 0.2, 0.09 + Math.sin(round) * r * 1.1, 0.03 + Math.cos(round) * r];
    });
    b.in(tone).hide(strand(ring, [thick, thick]), 0.006);
  }
  // the eye in a deep ringed socket
  socket(b, EYE, {
    wide: [1.5, 1.4], inside: INSIDE, lie: (x) => 0.012 - x * 0.42 - x * x * 6,
    folds: [[0.12, 0.0075, DARK], [0.62, 0.009, PALE]],
  });
  lid(b, EYE, { edge: () => -0.82, over: -1, tone: PALE, thick: 0.0085, rows: 2 });
  lid(b, EYE, { edge: (round) => 0.74 + 0.14 * round, over: 1, tone: PALE, thick: 0.0085, rows: 2 });
  // the brow: a spindle of roots twisted together, its inner end low and blunt
  const brow: Vec3Tuple[] = [[0.012, 0.12, 0.166], [0.045, 0.142, 0.18], [0.093, 0.155, 0.156], [0.135, 0.148, 0.108], [0.155, 0.128, 0.065]];
  b.in(WOOD).hide(strand(smoothed(brow, 2), [0.012, 0.018, 0.022, 0.023, 0.022, 0.02, 0.018, 0.013, 0.008]), 0.008);
  braid({ along: brow, radii: [0.026, 0.04, 0.041, 0.034, 0.018], count: 4, turns: 0.6, thick: 0.52, steps: 11 })
    .forEach((shape, i) => b.in(WORN[i % 3]).hide(shape, 0.001));
  // the lips, down at their corners, between moustache and beard
  b.in(PALE).hide(strand(smoothed([[0, -0.008, 0.15], [0.04, -0.013, 0.143], [0.078, -0.042, 0.116]], 3), [0.0135, 0.0115]), 0.006);
  b.in(DARK).hide(strand(smoothed([[0, -0.04, 0.15], [0.038, -0.044, 0.142], [0.07, -0.066, 0.118]], 3), [0.0155, 0.0125]), 0.006);
  b.cut(strand(smoothed([[0, -0.0235, 0.166], [0.04, -0.0285, 0.158], [0.082, -0.058, 0.13]], 3), [0.0045, 0.004]), 0.003);
  b.stain(strand(smoothed([[0, -0.0235, 0.158], [0.04, -0.0285, 0.15], [0.082, -0.058, 0.124]], 3), [0.0085, 0.007]), INSIDE, 0.004);
}

/** Its nose: a stub of a branch sawn off, its rings to the front. */
export function nose(): Geometry {
  const r = 0.037;
  const log = lathe([[r * 1.2, 0], [r * 1.05, 0.03], [r * 0.98, 0.074], [r * 0.93, 0.081], [r * 0.72, 0.082], [r * 0.48, 0.0825], [r * 0.24, 0.0825], [0.001, 0.083]], 14);
  toned(log, ({ x, y, z }) => {
    const out = Math.hypot(x, z) / r;
    if (y < 0.08) return mixed(WOOD, DARK, 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 7));
    return mixed(SAWN[0], SAWN[1], Math.round(out * 4) % 2 ? 0.75 : 0.05);
  });
  return log.rotateX(Math.PI / 2 - 0.05).translate(0, 0.056, 0.138);
}

/** The beard's body, for its locks to hang over: no longer than they hide from the side. */
export function beardForm(form: BodyForm, j: Joints, long = 1): void {
  const b = form.on(j.head, BEARD_ROOT);
  b.hide(strand([[0, -0.08, 0.075], [0, -0.08 - 0.07 * long, 0.1], [0, -0.08 - 0.14 * long, 0.118]], [0.052, 0.034, 0.01]), 0.03);
  form.pair(j.head, j.head, (s) => {
    s.hide(strand([[0.072, -0.055, 0.066], [0.066, -0.055 - 0.065 * long, 0.09], [0.042, -0.055 - 0.125 * long, 0.108]], [0.03, 0.02, 0.008]), 0.04);
  }, BEARD_ROOT);
}

/** Its locks of moss: three rows round the jaw, the middle's longest, and the moustache from under the nose out and down
 *  past the mouth; `grown` as many times as long, `thick` as many times as wide. */
export function beard(grown = 1, thick = 1): Geometry {
  const random = mulberry(23);
  const list: Lock[] = [];
  const row = (count: number, spread: number, low: number, out: number, long: number, wide: number): void => {
    for (let i = 0; i < count; i++) {
      const turn = ((i + random() * 0.8) / count - 0.5) * spread;
      const side = Math.abs(turn) / 1.55;
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const from: Vec3Tuple = [s * out, low + 0.055 * side ** 1.6, 0.066 + c * out * 0.86];
      const fall = long * (1 - 0.42 * side) * (0.8 + random() * 0.4);
      list.push({
        from, to: [from[0] * (0.82 + random() * 0.2) + s * 0.012, from[1] - fall, from[2] + 0.012 * c],
        out: [s, 0.05, c], wide: wide * (0.75 + random() * 0.6), bulge: 0.008 + random() * 0.012, wave: 0.02, hook: (random() - 0.5) * 2.6,
      });
    }
  };
  row(26, 2.4, -0.17, 0.094, 0.17 * grown, 0.0125 * thick);
  row(34, 2.8, -0.1, 0.11, 0.235 * grown, 0.0125 * thick);
  row(40, 3.2, -0.056, 0.121, 0.24 * grown, 0.0125 * thick);
  for (const side of [1, -1]) {
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      list.push({
        from: [side * (0.014 + t * 0.05), 0.026 + t * 0.012, 0.174 - t * 0.018],
        to: [side * (0.092 + t * 0.06 + random() * 0.012), -0.11 - random() * 0.1, 0.142 - t * 0.045],
        out: [side * 0.45, 0.15, 1], wide: 0.01 + random() * 0.007, bulge: 0.016, wave: 0.014, curl: -0.012,
      });
    }
  }
  return locks(list, { root: BEARD_ROOT, tips: BEARD_TIPS, seed: 7 });
}
