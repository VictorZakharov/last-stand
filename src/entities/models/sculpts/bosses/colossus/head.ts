// The Hollow Colossus's head (m, before its scale; its joint's space, its face along +z): a boulder of a head, two slabs
// of brow low over violet eyes, a broad flat nose, a tight wide mouth over a great cleft underlip of stone, a tusk
// standing up from either end of it, and ram's horns out of its temples.
import { Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../../form/bodyForm';
import { eyeball, eyeParts } from '../../../form/eyes';
import { together } from '../../../form/forged';
import { lidShell } from '../../../form/lidShells';
import { stood, tinted } from '../../../form/pieces';
import { socket, type EyeSeat } from '../../../form/sockets';
import { bothSides, spikes } from '../../../form/spikes';
import { smoothed, strand } from '../../../form/strand';
import type { Joints } from '../../../rig';
import { ellipsoid, slab } from '../../../sdf';
import { lathe, taperTube } from '../../../shapes';
import { EYE_AT } from './rig';
import type { FoeFace } from '../../../foeFace';
import { HORN, INSIDE, LASH, NOSE, PALE_STONE, STONE, TUSK } from './tones';

const EYE: EyeSeat = { at: EYE_AT, r: 0.0315, turn: [0, 0.14, 0] };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 0.62, pupil: 0.3, slit: 1.1, parts: eyeParts([0.5, 0.1, 0.95], 0.8, [0.17, 0.08, 0.3]), glint: 0.22,
}).rotateX(0.02).rotateY(0.08).translate(...EYE.at);

/** the eye's opening: how far it stands open over and under the line through its corners (rad) at a turn round it, that
 *  line lower at its inner end, and its upper lid straighter: a stern look */
const across = (round: number): number => Math.min(1, Math.abs(round) / 1.02);
const corners = (round: number): number => 0.01 + 0.19 * round;
/** Its left eye's upper lid, on a joint at the eye's middle that shuts it, and its lower one. */
export const upperLid = (): Geometry => together(
  lidShell(EYE, {
    edge: (round) => corners(round) + (0.27 + 0.06 * round) * (1 - across(round) ** 3),
    over: 1, tone: PALE_STONE, thick: 0.0075,
    line: { r: 0.0021, tone: LASH, reach: 0.98 },
  }),
).translate(-EYE_AT[0], -EYE_AT[1], -EYE_AT[2]);
export const lowerLid = (): Geometry => together(
  lidShell(EYE, {
    edge: (round) => corners(round) - 0.38 * (1 - across(round) ** 2.2), over: -1, tone: STONE, thick: 0.0065,
    line: { r: 0.0012, tone: LASH, reach: 0.98 },
  }),
);
/** The line its lips meet in. */
export function mouth(): Geometry {
  const line = smoothed([[0, -0.0065, 0.197], [0.05, -0.009, 0.187], [0.088, -0.021, 0.16], [0.112, -0.037, 0.128]], 3);
  return tinted(taperTube(line.map((at) => new Vec3(...at)), (t) => 0.006 * (1 - 0.45 * t), line.length, 6), LASH);
}

/** The head but its jaw. */
export function headOf(form: BodyForm, j: Joints, { brows: [left, right] }: FoeFace): void {
  const b = form.on(j.head, STONE);
  b.hide(ellipsoid(0, 0.112, 0.005, 0.158, 0.146, 0.145), 0.03);
  // the muzzle, and the bridge of the nose pressed in under the brow
  b.hide(ellipsoid(0, 0.018, 0.122, 0.108, 0.05, 0.07), 0.03);
  b.hide(strand([[0, 0.1, 0.156], [0, 0.066, 0.184]], [0.021, 0.027]), 0.014);
  b.in(NOSE).hide(ellipsoid(0, 0.053, 0.196, 0.036, 0.025, 0.03), 0.01);
  // (its forehead a slope back from its brow)
  b.in(STONE).hide(ellipsoid(0, 0.19, 0.075, 0.14, 0.05, 0.075), 0.03);
  form.pair(j.head, j.head, (side) => faceSide(side), STONE);
  // the brow: a slab as wide as half the face, its inner end low, on its own joint
  form.pair(left, right, (side) => {
    side.placed([0, 0, 0], [-0.1, 0.36, 0.27]).hide(slab(0.027, -0.027, 0.08, 0.082, 0.042, 0.034, 0.3, 0.013), 0.006);
  }, PALE_STONE);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  // cheekbones, a slab under each eye, and the jowls down over the corners of the jaw
  b.placed([0.104, 0.044, 0.104], [0, 0.6, -0.2]).hide(ellipsoid(0, 0, 0, 0.058, 0.028, 0.038), 0.012);
  b.hide(ellipsoid(0.142, 0.0, 0.05, 0.062, 0.098, 0.09), 0.03);
  b.hide(ellipsoid(0.15, 0.08, -0.01, 0.042, 0.08, 0.06), 0.03);
  // (the outer corner of the eye, its rock out to the lids)
  b.hide(ellipsoid(0.112, 0.094, 0.1, 0.04, 0.045, 0.042), 0.02);
  // the nose's wings and nostrils
  b.in(NOSE).hide(ellipsoid(0.04, 0.044, 0.184, 0.024, 0.019, 0.025), 0.007);
  b.cut(ellipsoid(0.0235, 0.033, 0.213, 0.0135, 0.0095, 0.02), 0.004);
  b.stain(ellipsoid(0.0235, 0.034, 0.207, 0.0155, 0.0115, 0.02), INSIDE, 0.004);
  // the upper lip, drawn down at its corner, and the crease from the nose to it
  b.in(STONE).hide(strand([[0, 0.021, 0.186], [0.06, 0.016, 0.172], [0.118, -0.02, 0.108]], [0.02, 0.02, 0.02]), 0.012);
  b.in(NOSE).hide(strand([[0, 0.004, 0.197], [0.05, 0.001, 0.187], [0.09, -0.012, 0.159]],
    [0.0095, 0.0095, 0.0075]), 0.004);
  b.cut(strand(smoothed([[0.056, 0.05, 0.19], [0.084, 0.03, 0.172], [0.112, -0.005, 0.142]], 2),
    [0.004, 0.0065]), 0.006);
  // the eye's socket, no wider than its lids fill
  socket(b, EYE, { wide: [1.32, 1.14], folds: [], inside: INSIDE, lie: () => 0 });
  // the boss a horn grows from
  b.in(STONE).hide(ellipsoid(0.142, 0.128, 0.018, 0.045, 0.062, 0.064), 0.02);
}

/** The jaw on its own joint, laid as it hangs at rest: a great underlip as wide as the face, cleft into blocks. */
export function jawForm(j: Joints, jaw: Node, rock: Pick<BodyForm, 'lumps' | 'mottle'>): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  form.size = 1.6;
  const shut: Vec3Tuple = [-0.09, 0, 0];
  form.on(jaw, STONE).placed([0, 0, 0], shut).hide(ellipsoid(0, -0.088, 0.045, 0.136, 0.064, 0.11), 0.03);
  form.pair(jaw, jaw, (brush) => {
    const b = brush.placed([0, 0, 0], shut);
    b.hide(strand([[0, -0.1, 0.126], [0.07, -0.101, 0.114], [0.122, -0.1, 0.06], [0.126, -0.07, -0.01]],
      [0.052, 0.055, 0.052, 0.042]), 0.02);
    // (the roll of the lip over it)
    b.in(PALE_STONE).hide(strand([[0, -0.057, 0.15], [0.07, -0.059, 0.139], [0.12, -0.071, 0.085]],
      [0.0155, 0.0165, 0.015]), 0.006);
    // (cleft from under its lip to its chin)
    for (const [x, z, r] of [[0, 0.186, 0.0125], [0.044, 0.182, 0.011], [0.088, 0.158, 0.0105]]) {
      b.cut(strand([[x, -0.082, z - 0.004], [x * 1.02, -0.108, z], [x * 0.97, -0.155, z - 0.032]],
        [r * 0.7, r, r * 0.9]), 0.005);
    }
  }, STONE);
  return Object.assign(form, rock);
}

/** Its horns, out of its temples, down and round to a point before its chest. */
export const horns = (): Geometry => spikes(bothSides([{
  at: [0.12, 0.126, 0.01], way: [1, 0, 0], long: 0.62, r: 0.062, ridges: 17, depth: 0.045, sides: 14, segments: 51, taper: 0.42,
  path: [[0.12, 0.124, 0.005], [0.235, 0.15, -0.005], [0.33, 0.1, 0.03], [0.365, -0.01, 0.1], [0.31, -0.12, 0.175], [0.235, -0.185, 0.225]],
}]), ...HORN);

/** where a tusk leaves the lip (the jaw's space) */
const TUSK_ROOT: Vec3Tuple = [0.099, -0.06, 0.131];
export const tusks = (): Geometry => spikes(bothSides([{
  at: TUSK_ROOT, way: [0.35, 1, 0.3], long: 0.14, r: 0.0285, hook: [0.012, 0, -0.03],
  segments: 10, sides: 12, taper: 0.55,
  path: [[0.088, -0.09, 0.114], [0.104, -0.046, 0.138], [0.117, 0.006, 0.147], [0.108, 0.056, 0.138]],
}]), ...TUSK);

/** The gum a tusk stands in, a clean ring in the lip (its left's). */
export const gum = (): Geometry => stood(
  tinted(lathe([[0.048, -0.028], [0.043, -0.005], [0.0375, 0.005], [0.0325, 0.0075], [0.024, 0.002]], 20), NOSE),
  TUSK_ROOT, [0.34, 0.8, 0.42],
);
