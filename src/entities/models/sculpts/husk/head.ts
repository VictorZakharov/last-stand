// The Hollow Husk's skull (m, a man's in the face's own space): a big smooth dome cracked from its crown to its brow, two
// great round sockets turned a little out, a ring of dark round the light in each, fat brows, one cocked high over the
// other, cheekbones bulging out over a pinched muzzle, a heart for a nose, and a jaw on its hinge tapering to its chin.
import { mergeGeometries, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { vertebra } from '../../form/bones';
import { frontOf, mirrored, patch, thread, type Spot } from '../../form/drawn';
import { eyeball, eyeParts } from '../../form/eyes';
import { rowPlaces, teeth } from '../../form/teeth';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { FACE_AT, FACE_SIZE, HINGE, onHead } from './rig';
import { BONE, BONES, CRACK, DARK, GRIME, SOCKET, TOOTH } from './tones';

/** its left socket: its middle, how far it's turned out (rad); the light in it stands `ahead` of that middle */
const ORBIT = { at: [0.0365, 0.0745, 0.0445] as Vec3Tuple, turned: 0.56, ahead: 0.0045 };
/** its left eye: its middle on the head's joint, its radius */
export const EYE = {
  at: onHead([ORBIT.at[0] + Math.sin(ORBIT.turned) * ORBIT.ahead, ORBIT.at[1], ORBIT.at[2] + Math.cos(ORBIT.turned) * ORBIT.ahead]),
  r: 0.0148 * FACE_SIZE,
};
/** each brow, from the nose out and down into the cheek: the left one cocked up, the right one pressed over its eye */
const BROWS: Record<1 | -1, Vec3Tuple[]> = {
  1: [[0.0085, 0.0865, 0.083], [0.0205, 0.1045, 0.0835], [0.039, 0.1175, 0.0745], [0.0585, 0.111, 0.0565], [0.0715, 0.092, 0.036]],
  [-1]: [[0.0085, 0.0875, 0.0835], [0.0265, 0.0945, 0.0865], [0.0485, 0.1, 0.076], [0.068, 0.0955, 0.053], [0.0745, 0.0805, 0.034]],
};
/** the gums' lines, from the middle back to the left */
const UPPER: Vec3Tuple[] = [[0, 0.0178, 0.084], [0.0165, 0.018, 0.0792], [0.0302, 0.0195, 0.0655], [0.0365, 0.023, 0.046]];
const LOWER: Vec3Tuple[] = [[0, -0.0138, 0.0805], [0.016, -0.0132, 0.076], [0.0292, -0.0108, 0.0622], [0.036, -0.006, 0.043]];
/** its nose, half an upturned heart from the top down */
const NOSE: Spot[] = [[0, 0.0585], [0.0042, 0.0555], [0.0092, 0.0455], [0.0118, 0.0385], [0.0102, 0.0345], [0.0056, 0.0342], [0.0022, 0.0375], [0, 0.0405]];

/** The skull before its sockets, its nose and its mouth are opened. */
function bare(form: BodyForm, j: Joints): void {
  const face = form.on(j.head, BONE).placed(FACE_AT, [0, 0, 0], FACE_SIZE);
  face.hide(ellipsoid(0, 0.104, -0.012, 0.0785, 0.072, 0.092), 0.01).hide(ellipsoid(0, 0.05, -0.028, 0.056, 0.032, 0.06), 0.022);
  // the muzzle, pinched under the cheeks, the ridge its teeth stand in, the bridge of its nose
  face.hide(ellipsoid(0, 0.05, 0.041, 0.0345, 0.032, 0.0425), 0.016);
  face.hide(strand(smoothed(UPPER.map(([x, y, z]) => [x * 0.98, y + 0.004, z - 0.005]), 3), [0.0098, 0.009]), 0.01);
  face.hide(strand([[0, 0.098, 0.076], [0, 0.064, 0.086]], [0.0098, 0.0075]), 0.014);
  form.pair(j.head, j.head, (own, side) => {
    const b = own.placed(FACE_AT, [0, 0, 0], FACE_SIZE);
    // the cheekbone, a fat bulge under the eye's outer half, and its thin arch back to the ear
    b.hide(ellipsoid(0.0585, 0.0465, 0.0445, 0.0215, 0.0175, 0.0235), 0.017);
    b.hide(strand(smoothed([[0.067, 0.0525, 0.032], [0.0745, 0.057, 0.006], [0.0705, 0.0575, -0.026]], 3), [0.0118, 0.0078, 0.0085]), 0.009);
    b.hide(strand(smoothed(BROWS[side], 3), [0.0118, 0.0135, 0.0125, 0.0112, 0.0095]), 0.013);
    b.hide(strand([BROWS[side][4], [0.072, 0.064, 0.033], [0.0655, 0.0515, 0.042]], [0.0095, 0.0088, 0.011]), 0.012);
    // the teeth's roots, showing through the bone over them
    for (const { at } of rowPlaces(UPPER, 5)) {
      b.hide(strand([[at.x, at.y + 0.001, at.z + 0.0022], [at.x * 0.9, at.y + 0.0135, at.z - 0.0035]], [0.0052, 0.003]), 0.0035);
    }
    b.cut(ellipsoid(0.0935, 0.082, 0.006, 0.0135, 0.0185, 0.026), 0.018);
  }, BONE);
}

export function skullOf(form: BodyForm, j: Joints): void {
  bare(form, j);
  const face = form.on(j.head, BONE).placed(FACE_AT, [0, 0, 0], FACE_SIZE);
  form.pair(j.head, j.head, (own) => {
    const orbit = own.placed(FACE_AT, [0, 0, 0], FACE_SIZE).placed(ORBIT.at, [0, ORBIT.turned, 0]);
    orbit.cut(ellipsoid(0, 0, 0.022, 0.0258, 0.0252, 0.042), 0.0035).stain(ellipsoid(0, 0, 0.012, 0.0255, 0.0249, 0.036), SOCKET, 0.003);
  }, BONE);
  // the dark of its mouth behind the teeth
  face.in(DARK).hide(ellipsoid(0, 0.004, 0.004, 0.037, 0.029, 0.013), 0.002);
  // the chip its crack began at
  face.cut(ellipsoid(0.007, 0.1785, 0.012, 0.0145, 0.007, 0.0105), 0.002).stain(ellipsoid(0.007, 0.175, 0.012, 0.0145, 0.007, 0.0105), GRIME, 0.003);
  face.stain(ellipsoid(0, 0.004, 0.03, 0.05, 0.012, 0.05), GRIME, 0.008);
}

/** What's drawn on its skull: the crack down from its crown, the seams branching off it, its nose. */
export function marks(j: Joints): Geometry {
  const form = new BodyForm(j.root, [j.head]);
  form.size = 0.45;
  bare(form, j);
  const onFace = frontOf(form, j);
  const own = (spots: Spot[]): Spot[] => spots.map(([x, y]) => [x * FACE_SIZE, FACE_AT[1] + y * FACE_SIZE]);
  const line = (spots: Spot[], r: number, end = 0.35): Geometry => thread(onFace, own(spots), r, (t) => 1 - (1 - end) * t, CRACK);
  return mergeGeometries([
    line([[0.006, 0.1725], [0.0015, 0.164], [0.005, 0.155], [0.0005, 0.1465], [0.004, 0.137], [-0.001, 0.128], [0.0025, 0.1185], [0.0005, 0.108]], 0.0019),
    line([[0.002, 0.1345], [-0.011, 0.1385], [-0.0265, 0.1355], [-0.043, 0.1385], [-0.058, 0.131]], 0.001),
    line([[0.003, 0.131], [0.0145, 0.1385], [0.031, 0.1465], [0.048, 0.1445], [0.0605, 0.133], [0.0655, 0.119]], 0.001),
    patch(onFace, own(mirrored(NOSE)), own([[0, 0.0465]])[0], DARK),
  ].map((piece) => (piece.index ? piece.toNonIndexed() : piece)))!;
}

/** Its neck: four bones of the back, stooping forward to the skull. */
export function neckOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.neck, BONE);
  for (let i = 0; i < 4; i++) vertebra(b, [0, 0.128 - i * 0.041, -0.018 - 0.013 * i], 0.0265, 0.04, BONES, 0.12);
}

/** Its lower jaw on `jaw` (its hinge at the joint), shut: a wall of bone from the teeth in to a narrow chin, its foot
 *  rising to a corner under the ear, a thin plate up from that to the hinge. */
export function jawForm(j: Joints, jaw: Node): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  form.size = 0.4;
  const at = HINGE.map((v) => -v * FACE_SIZE) as Vec3Tuple;
  const middle = form.on(jaw, BONE).placed(at, [0, 0, 0], FACE_SIZE);
  middle.in(BONE).hide(ellipsoid(0, -0.0465, 0.0655, 0.0225, 0.0095, 0.0125), 0.009);
  form.pair(jaw, jaw, (own) => {
    const b = own.placed(at, [0, 0, 0], FACE_SIZE);
    const wall = (points: Vec3Tuple[], r: number[], blend: number): void => { b.in(BONE).hide(strand(smoothed(points, 3), r), blend); };
    wall([...LOWER.map(([x, y, z]): Vec3Tuple => [x, y - 0.004, z - 0.0045]), [0.0445, -0.004, 0.02]], [0.0086, 0.0082, 0.0078], 0.005);
    wall([[0, -0.0295, 0.0715], [0.0155, -0.029, 0.0675], [0.029, -0.0255, 0.0525], [0.0415, -0.019, 0.026], [0.0485, -0.0115, 0.006]], [0.0092, 0.0088, 0.0082], 0.009);
    wall([[0, -0.0425, 0.067], [0.015, -0.0415, 0.063], [0.0275, -0.0345, 0.0475], [0.0405, -0.0245, 0.022], [0.05, -0.0125, 0.002]], [0.0098, 0.0092, 0.008, 0.0082], 0.009);
    for (const { at: root } of rowPlaces(LOWER, 5)) {
      b.hide(strand([[root.x, root.y + 0.001, root.z + 0.0012], [root.x * 0.93, root.y - 0.0135, root.z - 0.006]], [0.0046, 0.0028]), 0.0035);
    }
    // the broad plate up to the hinge, under the cheek's arch, and the knob it turns on
    const plate = b.placed([0.0525, 0.009, 0.0025], [0.3, 0, -0.14]);
    plate.hide(ellipsoid(0, 0, 0, 0.0074, 0.031, 0.0205), 0.01);
    b.hide(strand([[0.0545, 0.014, -0.012], [0.058, 0.038, -0.0215]], [0.0085, 0.0088]), 0.009);
  }, BONE);
  return form;
}

/** The upper teeth, on the head's joint: blunt, a little crooked. */
export const upperTeeth = (): Geometry => teeth({
  along: UPPER, count: 5, size: [0.0132, 0.0218, 0.0108], back: 0.8, up: -1, uneven: 0.13, seed: 5,
}, TOOTH).scale(FACE_SIZE, FACE_SIZE, FACE_SIZE).translate(...FACE_AT);

/** The lower teeth, on the jaw's joint, one of them lost. */
export const lowerTeeth = (): Geometry => teeth({
  along: LOWER, count: 5, size: [0.0122, 0.0172, 0.01], back: 0.82, up: 1, uneven: 0.16, missing: [8], seed: 12,
}, TOOTH).translate(-HINGE[0], -HINGE[1], -HINGE[2]).scale(FACE_SIZE, FACE_SIZE, FACE_SIZE);

/** An eye: amber, the pupil small, looking ahead and a little in. */
export const eyeLight = (): Geometry => eyeball({
  r: EYE.r, iris: 1.3, pupil: 0.34, parts: eyeParts([0.8, 0.25, 0.008], 0.6, [0.035, 0.016, 0.009]),
}).rotateY(0.2).rotateX(0.03).translate(...new Vec3(...EYE.at).toArray());
