// The Cinder Brute's head (m, on its joint, +z ahead): low and broad, two great rocks for brows split by a molten crack,
// small eyes burning under them, a flat nose, and a great underlip its tusks stand up from, its corners turned down.
import type { Geometry, Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { emberParts, eyeball } from '../../form/eyes';
import { lid, socket, type EyeSeat } from '../../form/sockets';
import type { FoeFace } from '../../foeFace';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { INSIDE, PALE_STONE, STONE } from './tones';

const EYE: EyeSeat = { at: [0.057, 0.084, 0.137], r: 0.0195, turn: [0, 0.16, 0] };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 1.2, pupil: 0, parts: emberParts([0.7, 0.26, 0.03], [0.55, 0.09, 0.005]), glint: 0.16,
}).rotateY(0.16).translate(...EYE.at);

/** The head but its jaw. */
export function headOf(form: BodyForm, j: Joints, { brows: [left, right] }: FoeFace): void {
  const b = form.on(j.head, STONE);
  b.hide(ellipsoid(0, 0.092, 0.015, 0.145, 0.124, 0.135), 0.03);
  // the muzzle, and a flat nose, its bridge pressed in under the brow
  b.hide(ellipsoid(0, 0.02, 0.125, 0.098, 0.044, 0.066), 0.03);
  b.hide(strand([[0, 0.092, 0.158], [0, 0.064, 0.186]], [0.02, 0.026]), 0.014);
  b.in(PALE_STONE).hide(ellipsoid(0, 0.052, 0.198, 0.036, 0.021, 0.028), 0.01);
  form.pair(j.head, j.head, (side) => faceSide(side), STONE);
  // the brow: a rock as wide as half the face, its inner end low, on its own joint
  form.pair(left, right, (side) => {
    side.placed([0, 0, 0], [0.1, 0.42, 0.23]).hide(ellipsoid(0, 0, 0, 0.073, 0.032, 0.05), 0.006);
  }, PALE_STONE);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  // cheekbones, and jowls down over the corners of the jaw
  b.placed([0.1, 0.05, 0.1], [0, 0.6, -0.2]).hide(ellipsoid(0, 0, 0, 0.052, 0.027, 0.034), 0.014);
  b.hide(ellipsoid(0.142, -0.008, 0.052, 0.062, 0.09, 0.086), 0.02);
  b.hide(ellipsoid(0.15, 0.066, -0.005, 0.036, 0.06, 0.05), 0.02);
  // the nose's wings and nostrils
  b.in(PALE_STONE).hide(ellipsoid(0.041, 0.044, 0.186, 0.0235, 0.0185, 0.024), 0.007);
  b.cut(ellipsoid(0.0235, 0.035, 0.212, 0.0125, 0.009, 0.018), 0.004);
  b.stain(ellipsoid(0.0235, 0.036, 0.207, 0.0145, 0.011, 0.018), INSIDE, 0.004);
  // the upper lip, short, drawn down at its corner
  b.in(STONE).hide(strand([[0, 0.008, 0.184], [0.058, 0.002, 0.17], [0.112, -0.034, 0.108]], [0.021, 0.021, 0.02]), 0.012);
  // the crease from the nose to the mouth's corner
  b.cut(strand(smoothed([[0.054, 0.05, 0.186], [0.08, 0.026, 0.168], [0.104, -0.012, 0.138]], 2), [0.004, 0.006]), 0.006);
  // the eye deep in its socket: a bag under it, a lid across its top
  socket(b, EYE, { wide: [1.65, 1.35], folds: [], inside: INSIDE, lie: () => 0 });
  lid(b, EYE, { edge: (round) => -0.8 - 0.05 * round, over: -1, tone: PALE_STONE, thick: 0.0082, rows: 2 });
  lid(b, EYE, { edge: (round) => 0.72 + 0.24 * round, over: 1, tone: STONE, thick: 0.0085, rows: 2 });
  // (another rock over the brow, the skull's own)
  b.in(STONE).placed([0.066, 0.171, 0.102], [-0.35, 0.3, 0.1]).hide(ellipsoid(0, 0, 0, 0.068, 0.031, 0.052), 0.007);
}

/** The jaw on its own joint, laid as it hangs at rest: a great underlip as wide as the face, a heavy cleft chin. */
export function jawForm(j: Joints, jaw: Node, lumps: BodyForm['lumps']): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  form.size = 1.6;
  const shut: Vec3Tuple = [-0.09, 0, 0];
  form.on(jaw, STONE).placed([0, 0, 0], shut).hide(ellipsoid(0, -0.084, 0.05, 0.142, 0.058, 0.115), 0.03);
  form.pair(jaw, jaw, (brush) => {
    const b = brush.placed([0, 0, 0], shut);
    b.hide(strand([[0, -0.066, 0.146], [0.074, -0.067, 0.132], [0.132, -0.082, 0.066], [0.128, -0.06, -0.005]], [0.047, 0.051, 0.05, 0.04]), 0.02);
    b.hide(ellipsoid(0.036, -0.116, 0.142, 0.04, 0.032, 0.032), 0.012);
    // (the roll of the lip over it)
    b.in(PALE_STONE).hide(strand([[0, -0.034, 0.158], [0.074, -0.036, 0.145], [0.132, -0.05, 0.085]], [0.0165, 0.0175, 0.015]), 0.008);
  }, STONE);
  form.lumps = lumps;
  return form;
}
