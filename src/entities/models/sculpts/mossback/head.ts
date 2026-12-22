// The Mossback's head (m, on its joint, +z ahead): a grumpy old boar's, broad and flat, small eyes deep under a wrinkled
// brow, a round snout, and a heavy jaw its two great tusks curl up out of, a mouthful of small teeth between them.
import type { Geometry, Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import { mulberry } from '../../../../util';
import { BodyForm, type Brush, type Tone } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { eyeball, eyeParts } from '../../form/eyes';
import { locks, type Lock } from '../../form/locks';
import { lid, socket, type EyeSeat } from '../../form/sockets';
import { bothSides, spikes } from '../../form/spikes';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { HIDE, INSIDE, IVORY, MOSS_DEEP, MOSS_TIPS, PALE } from './tones';

const EYE: EyeSeat = { at: [0.066, 0.084, 0.138], r: 0.0185, turn: [0, 0.18, 0] };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 0.86, pupil: 0.36, parts: eyeParts([0.85, 0.34, 0.02], 0.7, [0.13, 0.075, 0.03]),
}).rotateY(0.1).translate(...EYE.at);

/** A fold of the face through `points` and its mirror image's, one line across. */
const across = (points: Vec3Tuple[]): Vec3Tuple[] => [...points.slice(1).reverse().map(([x, y, z]): Vec3Tuple => [-x, y, z]), ...points];

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, HIDE);
  b.hide(ellipsoid(0, 0.068, 0.02, 0.14, 0.1, 0.135), 0.03);
  b.hide(ellipsoid(0, 0.055, -0.1, 0.14, 0.13, 0.12), 0.06);
  b.hide(ellipsoid(0, 0.112, 0.01, 0.132, 0.088, 0.112), 0.03);
  // the snout: broad, blunt, a round disc at its end
  b.hide(strand([[0, 0.058, 0.1], [0, 0.047, 0.17], [0, 0.046, 0.218]], [0.075, 0.061, 0.052]), 0.03);
  b.in(PALE).hide(ellipsoid(0, 0.047, 0.234, 0.06, 0.042, 0.022), 0.01);
  const rim = Array.from({ length: 17 }, (_, i): Vec3Tuple => {
    const round = (i / 16) * Math.PI * 2;
    return [Math.cos(round) * 0.05, 0.047 + Math.sin(round) * 0.034, 0.248 - Math.abs(Math.cos(round)) * 0.006];
  });
  b.hide(strand(rim, [0.0105, 0.0105]), 0.007);
  form.pair(j.head, j.head, (side) => faceSide(side), HIDE);
  // wrinkles over the snout, and across the forehead
  for (let i = 0; i < 3; i++) {
    b.in(i % 2 ? PALE : HIDE).hide(strand(smoothed(across([[0, 0.101 + i * 0.007, 0.186 - i * 0.02], [0.03, 0.095 + i * 0.007, 0.18 - i * 0.02], [0.054, 0.076 + i * 0.006, 0.168 - i * 0.022]]), 3), [0.0085, 0.0085]), 0.006);
  }
  for (const [y, z] of [[0.148, 0.112], [0.163, 0.09], [0.174, 0.066]]) {
    b.in(PALE).hide(strand(smoothed(across([[0, y - 0.006, z + 0.006], [0.045, y + 0.003, z], [0.1, y - 0.008, z - 0.045]]), 3), [0.012, 0.009]), 0.014);
  }
  b.stain(ellipsoid(0, -0.03, 0.1, 0.095, 0.03, 0.12), INSIDE, 0.008);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  // the lip, drooping over the teeth, up again into the cheek at the mouth's corner: a sour smile
  b.in(PALE).hide(strand(smoothed([[0.0, 0.006, 0.213], [0.052, 0.004, 0.196], [0.096, -0.006, 0.142], [0.124, 0.004, 0.08]], 3), [0.018, 0.019]), 0.014);
  b.in(HIDE).hide(ellipsoid(0.102, 0.026, 0.072, 0.052, 0.046, 0.075), 0.02);
  b.hide(ellipsoid(0.06, 0.036, 0.142, 0.048, 0.03, 0.05), 0.018);
  // folds from the snout round the cheek and down to the jaw
  b.hide(strand(smoothed([[0.056, 0.066, 0.17], [0.098, 0.066, 0.13], [0.136, 0.044, 0.07], [0.132, 0.004, 0.04]], 3), [0.0115, 0.0145]), 0.007);
  b.in(PALE).hide(strand(smoothed([[0.062, 0.044, 0.176], [0.1, 0.034, 0.142], [0.13, 0.014, 0.09]], 3), [0.0095, 0.0095]), 0.006);
  // the nostrils, round, looking ahead
  b.cut(ellipsoid(0.0225, 0.047, 0.262, 0.0155, 0.0165, 0.048), 0.004);
  b.stain(ellipsoid(0.0225, 0.047, 0.235, 0.0175, 0.0185, 0.03), INSIDE.map((share) => share * 0.35) as Tone, 0.002);
  // the eye deep under the brow, heavy lids above and below
  socket(b, EYE, { wide: [1.55, 1.25], folds: [], inside: INSIDE, lie: () => 0 });
  lid(b, EYE, { edge: () => -0.86, over: -1, tone: PALE, thick: 0.0078, rows: 3 });
  lid(b, EYE, { edge: (round) => 0.8 + 0.2 * round, over: 1, tone: HIDE, thick: 0.008, rows: 2 });
  b.in(PALE).hide(strand(smoothed([[0.034, 0.066, 0.158], [0.066, 0.053, 0.156], [0.1, 0.066, 0.124]], 3), [0.0085, 0.0095]), 0.006);
  // the brow: a slab of hide slanting in and down to a frown over the snout
  b.in(HIDE).placed([0.07, 0.131, 0.116], [0.05, 0.44, 0.2]).hide(ellipsoid(0, 0, 0, 0.078, 0.03, 0.05), 0.016);
  for (const up of [0.004, 0.02]) {
    b.in(PALE).hide(strand(smoothed([[0.01, 0.101 + up, 0.163 - up * 0.5], [0.05, 0.116 + up, 0.163 - up * 0.6], [0.096, 0.134 + up * 0.8, 0.134 - up], [0.122, 0.132 + up * 0.5, 0.096 - up]], 3), [0.0105, 0.0085]), 0.006);
  }
  b.in(PALE).hide(strand(smoothed([[0.008, 0.098, 0.166], [0.011, 0.12, 0.16], [0.007, 0.14, 0.141]], 2), [0.0085, 0.007]), 0.006);
  // an ear like a leaf, its rim curled, a bite out of it
  const ear = b.placed([0.14, 0.092, 0.035], [0.1, -0.15, -0.05]);
  ear.in(HIDE).hide(strand(smoothed([[-0.02, -0.03, 0], [0.03, -0.036, -0.004], [0.092, 0.01, -0.012]], 3), [0.014, 0.009]), 0.01);
  ear.hide(strand(smoothed([[-0.02, 0.03, 0], [0.028, 0.048, -0.004], [0.092, 0.01, -0.012]], 3), [0.015, 0.009]), 0.01);
  ear.in(PALE).hide(ellipsoid(0.03, 0.004, -0.008, 0.048, 0.036, 0.009), 0.008);
  ear.cut(ellipsoid(0.066, -0.026, 0, 0.012, 0.011, 0.03), 0.004);
}

/** The jaw, on its own joint, laid as it hangs at rest: broad and heavy, its lip rolled, cheeks at its corners. */
export function jawForm(j: Joints, jaw: Node): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  form.size = 1.5;
  const b = form.on(jaw, HIDE).placed([0, 0, 0], SHUT);
  b.hide(ellipsoid(0, -0.066, 0.085, 0.11, 0.038, 0.12), 0.02);
  b.hide(ellipsoid(0, -0.066, 0.17, 0.06, 0.032, 0.05), 0.025);
  form.pair(jaw, jaw, (side) => {
    const s = side.placed([0, 0, 0], SHUT);
    s.in(PALE).hide(strand(smoothed([[0.0, -0.042, 0.206], [0.056, -0.042, 0.188], [0.1, -0.034, 0.12], [0.122, -0.012, 0.03]], 3), [0.021, 0.0215]), 0.012);
    s.in(HIDE).hide(ellipsoid(0.098, -0.05, 0.03, 0.045, 0.05, 0.08), 0.025);
    // folds under the lip
    s.hide(strand(smoothed([[0, -0.075, 0.206], [0.05, -0.072, 0.19], [0.094, -0.064, 0.13]], 3), [0.011, 0.011]), 0.007);
  }, HIDE);
  // (its mouth's dark, so no day shows between its teeth)
  b.in(INSIDE).hide(ellipsoid(0, -0.022, 0.09, 0.088, 0.03, 0.098), 0.006);
  return form;
}
const SHUT: Vec3Tuple = [-0.13, 0, 0];

/** Two great tusks curling up and out over the lip, and small pointed teeth between and behind them, on the jaw. */
export const tusks = (): Geometry => spikes(bothSides([
  { at: [0.082, -0.054, 0.15], way: [0.62, 0.5, 0.5], long: 0.122, r: 0.031, hook: [0.036, 0.024, 0.0], curl: [-0.03, 0.045, 0.0], sides: 10, segments: 10, taper: 0.5 },
  { at: [0.013, -0.038, 0.194], way: [0, 1, 0.16], long: 0.038, r: 0.0092, sides: 6, segments: 4, taper: 0.7 },
  { at: [0.037, -0.036, 0.188], way: [0.05, 1, 0.14], long: 0.044, r: 0.01, sides: 6, segments: 4, taper: 0.7 },
  { at: [0.108, -0.026, 0.105], way: [0.12, 1, 0], long: 0.036, r: 0.0088, sides: 6, segments: 4, taper: 0.7 },
  { at: [0.114, -0.02, 0.078], way: [0.12, 1, 0], long: 0.03, r: 0.008, sides: 6, segments: 4, taper: 0.7 },
]), ...IVORY).rotateX(SHUT[0]);

/** Moss hanging over its forehead and down either side of its head before the ears, off its crown. */
export function forelock(): Geometry {
  const random = mulberry(53);
  const list = Array.from({ length: 78 }, (_, i): Lock => {
    const turn = ((i + random()) / 78 - 0.5) * 3.7;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const low = 0.05 + 0.1 * s * s;
    const from: Vec3Tuple = [s * 0.155, 0.222 - 0.04 * s * s + random() * 0.012, -0.01 + c * 0.115];
    return {
      from, to: [s * (0.185 + random() * 0.016), 0.215 - low * (0.55 + random() * 0.8), -0.01 + c * 0.15], out: [s, 0.7, c],
      wide: 0.0105 + random() * 0.007, bulge: 0.01 + random() * 0.01, wave: 0.004, curl: 0.012,
    };
  });
  return locks(list, { root: MOSS_DEEP, tips: MOSS_TIPS, seed: 9, steps: 4 });
}

/** Its beard: moss in long thin locks from under its lip and its jaw, the middle's longest. */
export function beard(): Geometry {
  const random = mulberry(37);
  const list = [[24, 0.112, 0.15, 0.24], [20, 0.1, 0.115, 0.2], [14, 0.085, 0.07, 0.15]].flatMap(([count, wide, ahead, long], row) => (
    Array.from({ length: count }, (_, i): Lock => {
      const side = ((i + random()) / count - 0.5) * 2;
      const from: Vec3Tuple = [side * wide, -0.082 + side * side * 0.022 + row * 0.004, ahead + 0.042 * (1 - side * side)];
      const fall = long * (1 - 0.45 * side * side) * (0.75 + random() * 0.55);
      return {
        from, to: [from[0] * 0.9 + (random() - 0.5) * 0.02, from[1] - fall, from[2] - 0.01], out: [side * 0.8, 0.1, 1],
        wide: 0.012 + random() * 0.009, bulge: 0.008, wave: 0.012, curl: 0.012,
      };
    })
  ));
  return locks(list, { root: MOSS_DEEP, tips: MOSS_TIPS, seed: 5 });
}
