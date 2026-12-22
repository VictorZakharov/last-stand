// The Voidling's head: big and round, a snub nose, two great slanted eyes under heavy expressive brows, a wide crooked
// grin with a fang up at either side, a bat's ears and two ridged horns. Its jaw is the same skull parted along the grin
// (form/jaw.ts). On the head's joint (m), +z ahead.
import type { Geometry, Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { parted } from '../../form/jaw';
import { bothSides, spikes } from '../../form/spikes';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { JAW_AT } from './rig';
import { BROW, FANG, FLESH, HARD, HORN, INSIDE, PALE, SKIN } from './tones';

/** each eye (its left): its ball, its half sizes, and how it's turned to follow the brow */
export const EYE = { at: [0.0485, 0.1085, 0.0665] as Vec3Tuple, turn: [-0.05, 0.42, 0.2] as Vec3Tuple, size: [0.0315, 0.0245, 0.0265] as Vec3Tuple };

/** the grin: a little higher at its left corner */
const grin = (x: number): number => 0.0405 + 0.03 * (x / 0.08) ** 2 + x * 0.03;
const MOUTH = { line: grin, corner: { y: 0.0765, z: 0.041 }, back: 1.15, reach: 0.17 };
const HALVES = parted(MOUTH, 0.0012, 0.002);
/** the grin's line along the face, `up` over it */
const lip = (up: number, out: number): Vec3Tuple[] => [-0.082, -0.062, -0.036, 0, 0.036, 0.062, 0.082].map((x) => (
  [x, grin(x) + up, 0.112 + out - (Math.abs(x) / 0.082) ** 2.2 * 0.062]
));

/** a lip's roll, `r` thick and thinning out at the grin's corners (m, one a point of the smoothed line): cut off there,
 *  the two hooked down over the cheek */
const rolled = (r: number): number[] => Array.from({ length: 13 }, (_, i) => r * (1 - 0.75 * (Math.abs(i / 6 - 1) ** 4)));

/** The skull and the face's fullness, the head's and the jaw's alike. */
function skull(b: Brush): void {
  b.in(SKIN);
  b.hide(ellipsoid(0, 0.12, -0.012, 0.108, 0.096, 0.1), 0.02);
  b.hide(ellipsoid(0, 0.078, 0.014, 0.103, 0.064, 0.086), 0.03);
  b.in(PALE).hide(ellipsoid(0, 0.054, 0.064, 0.066, 0.04, 0.05), 0.02);
  b.hide(ellipsoid(0, 0.022, 0.05, 0.05, 0.024, 0.044), 0.022);
  for (const side of [1, -1]) b.in(PALE).hide(ellipsoid(side * 0.074, 0.074, 0.042, 0.033, 0.03, 0.036), 0.016);
}

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, SKIN);
  skull(b);
  // the snub nose, broad, its nostrils round
  b.in(SKIN).hide(strand([[0, 0.125, 0.08], [0, 0.098, 0.103], [0, 0.082, 0.117]], [0.013, 0.0145, 0.0165]), 0.014);
  form.pair(j.head, j.head, (s) => faceSide(s), SKIN);
  form.pair(j.head, j.head, (s) => ear(s), SKIN);
  b.cut(HALVES.room, 0.002);
  b.stain(HALVES.roof, INSIDE, 0.0015);
  // the upper lip, a soft roll over the grin
  b.in(PALE).hide(strand(smoothed(lip(0.0075, -0.0035), 2), rolled(0.0062)), 0.007);
  neck(form, j);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  b.in(SKIN).hide(ellipsoid(0.0165, 0.0805, 0.1135, 0.0125, 0.0115, 0.0125), 0.008);
  b.cut(ellipsoid(0.0125, 0.0765, 0.13, 0.0058, 0.0062, 0.0125), 0.003);
  b.stain(ellipsoid(0.0125, 0.0765, 0.126, 0.0068, 0.0072, 0.0125), INSIDE, 0.002);
  // the eye's socket and its lids
  const eye = b.placed(EYE.at, EYE.turn);
  eye.cut(ellipsoid(0, 0, 0.014, 0.034, 0.0255, 0.03), 0.005);
  eye.stain(ellipsoid(0, 0, 0.012, 0.0375, 0.029, 0.032), HARD, 0.004);
  eye.in(SKIN).hide(strand(smoothed([[-0.034, -0.005, 0.0165], [-0.012, 0.0205, 0.0275], [0.014, 0.0225, 0.0225], [0.036, 0.004, 0.002]], 3), [0.0062, 0.0066]), 0.004);
  eye.in(PALE).hide(strand(smoothed([[-0.034, -0.007, 0.0165], [-0.012, -0.0245, 0.0245], [0.014, -0.0235, 0.0195], [0.036, 0.0, 0.002]], 3), [0.0062, 0.0066]), 0.005);
  // a heavy brow, thickest over the nose
  b.in(BROW).hide(strand(smoothed([[0.017, 0.128, 0.0985], [0.034, 0.145, 0.0965], [0.064, 0.16, 0.074], [0.094, 0.147, 0.034]], 3),
    [0.0145, 0.0165, 0.0172, 0.0168, 0.0158, 0.0145, 0.0125, 0.01, 0.0075, 0.0055]), 0.006);
  // the crease at the grin's end
  b.in(PALE).hide(strand(smoothed([[0.084, 0.052, 0.05], [0.093, 0.071, 0.045], [0.088, 0.088, 0.05]], 3), [0.0062, 0.0058]), 0.007);
  // the swelling each horn grows from
  b.in(SKIN).hide(ellipsoid(0.054, 0.19, -0.022, 0.04, 0.024, 0.038), 0.016);
}

/** A bat's ear, held out and up: a big cupped leaf, its rim thick, rosy inside. */
function ear(b: Brush): void {
  const s = b.placed([0.094, 0.1, -0.02], [0, 0.24, 0.24]);
  s.in(SKIN).hide(ellipsoid(0.004, 0.0, 0, 0.028, 0.036, 0.019), 0.014);
  const thin = [0.0098, 0.0094, 0.009, 0.0085, 0.008, 0.0074, 0.0064, 0.0052, 0.0038, 0.0022];
  s.hide(strand(smoothed([[0.0, 0.031, -0.002], [0.05, 0.055, -0.008], [0.11, 0.052, -0.014], [0.175, 0.034, -0.018]], 3), thin), 0.006);
  s.hide(strand(smoothed([[0.004, -0.03, 0.004], [0.045, -0.042, 0.005], [0.1, -0.022, -0.004], [0.175, 0.032, -0.018]], 3), thin), 0.006);
  s.in(FLESH);
  s.hide(ellipsoid(0.055, 0.008, -0.012, 0.064, 0.046, 0.0062), 0.006);
  s.hide(ellipsoid(0.11, 0.02, -0.016, 0.056, 0.027, 0.0052), 0.006);
  s.in(PALE).hide(strand([[0.012, -0.004, 0.004], [0.06, 0.012, -0.003], [0.105, 0.022, -0.01]], [0.0062, 0.0035]), 0.006);
}

function neck(form: BodyForm, j: Joints): void {
  form.on(j.neck, SKIN).hide(strand([[0, -0.04, -0.016], [0, 0.04, -0.012], [0, 0.13, -0.014]], [0.056, 0.05, 0.058]), 0.03);
}

/** The jaw, on its own joint: the skull under its grin. */
export function jawForm(j: Joints, jaw: Node): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  const b = form.on(jaw, SKIN).placed([-JAW_AT[0], -JAW_AT[1], -JAW_AT[2]]);
  skull(b);
  b.cut(HALVES.rest, 0.002);
  b.in(PALE).hide(strand(smoothed(lip(-0.0085, -0.004), 2), rolled(0.0066)), 0.007);
  b.stain(HALVES.lips, INSIDE, 0.0015);
  return form;
}

/** Two fangs up over the upper lip from the grin's corners, on the jaw. */
export const fangs = (): Geometry => spikes(bothSides([
  // (rooted in the grin's line, up over the lip's roll: set on the lip's face, its cut end showed)
  { at: [0.0465, 0.008, 0.1155], way: [0.12, 1, 0.36], long: 0.024, r: 0.0098, hook: [0.001, 0, -0.004], sides: 8, segments: 5, taper: 0.62 },
]), ...FANG);

/** The horns: stout at the root, out of the crown's sides, back and up. */
export const horns = (): Geometry => spikes(bothSides([{
  at: [0.054, 0.186, -0.022], way: [0.55, 0.95, -0.4], long: 0.25, r: 0.036, hook: [-0.01, 0.03, 0.0], curl: [-0.03, 0.0, 0.055],
  ridges: 12, depth: 0.1, sides: 10, segments: 24, taper: 0.7,
}]), ...HORN);
