// The Ossuary Cantor's skull (m, a man's in the face's own space, drawn `FACE_SIZE` times as large): a tall smooth
// forehead under its crown, brows raised at the nose and sloping away as an old singer's on a sad note, two round
// sockets with a warm light deep in each, round cheekbones with their arches back to the ear, and a long jaw dropped
// in song.
import { type Geometry, type Node, type Vec3Tuple, Vec3 } from '../../../../../engine/api/index.ts';
import { BodyForm } from '../../../form/bodyForm';
import { emberParts, eyeball, litAt } from '../../../form/eyes';
import { tinted } from '../../../form/pieces';
import { smoothed, strand } from '../../../form/strand';
import { rowPlaces, teeth } from '../../../form/teeth';
import { ellipsoid } from '../../../sdf';
import { noise3, taperTube } from '../../../shapes';
import type { CantorRig } from './rig';
import { BONE, CRACK, DARK, GRISTLE, SOCKET, TOOTH } from './tones';

/** how much larger than a man's it is, and where the face's own space stands on its joint: its jaw's hinge on the
 *  jaw's */
export const FACE_SIZE = 3.6;
const HINGE: Vec3Tuple = [0, 0.036, -0.006];
export const FACE_AT: Vec3Tuple = [0, 0.006 - HINGE[1] * FACE_SIZE, 0.045 - HINGE[2] * FACE_SIZE];

const ORBIT = { at: [0.034, 0.08, 0.05] as Vec3Tuple, turned: 0.3 };
/** each brow from the nose out: up at its inner end, and down past the eye */
const BROW: Vec3Tuple[] = [
  [0.0095, 0.0975, 0.0745], [0.0148, 0.1115, 0.0775], [0.03, 0.1125, 0.0745], [0.0475, 0.102, 0.0635],
    [0.0605, 0.088, 0.0475],
];
/** the gums' lines, from the middle back to the left; the lower one's with its mouth nearly shut */
const UPPER: Vec3Tuple[] = [[0, 0.0275, 0.077], [0.0155, 0.0275, 0.0725], [0.0285, 0.029, 0.0585],
  [0.0345, 0.032, 0.038]];
const LOWER: Vec3Tuple[] = [[0, -0.0085, 0.0735], [0.015, -0.0082, 0.0693], [0.0275, -0.0065, 0.0555],
  [0.0335, -0.003, 0.036]];

const patches = noise3(23);
const specks = noise3(61);
/** Old bone's own mottle: warm patches, and darker pits; and no light in it (its material's glow is read off its uv).
 *  */
export function aged(form: BodyForm, across: number): void {
  form.mapped = () => [0, litAt(0)];
  form.mottle = (x, y, z, out) => {
    const patch = 0.86 + 0.28 * patches(x * across + 9, y * across + 9, z * across + 9);
    const pit = specks(x * across * 7 + 5, y * across * 7 + 5, z * across * 7 + 5) > 0.8 ? 0.86 : 1;
    out.set(patch * pit, patch * pit * (0.97 + 0.03 * patch), patch * pit * (0.92 + 0.08 * patch));
  };
}

/** The bone before its sockets, its nose and its mouth are opened. */
function bare(form: BodyForm, skull: Node): void {
  const face = form.on(skull, BONE).placed(FACE_AT, [0, 0, 0], FACE_SIZE);
  face.hide(ellipsoid(0, 0.106, -0.018, 0.0775, 0.07, 0.0885), 0.01)
    .hide(ellipsoid(0, 0.068, -0.046, 0.058, 0.044, 0.054), 0.022);
  face.hide(ellipsoid(0, 0.114, 0.028, 0.06, 0.046, 0.046), 0.02);
  face.hide(ellipsoid(0, 0.049, 0.045, 0.0315, 0.027, 0.0345), 0.015);
  face.hide(strand(smoothed(UPPER.map(([x, y, z]) => [x * 0.97, y + 0.0045, z - 0.006]), 3), [0.0092, 0.0085]), 0.009);
  face.hide(strand([[0, 0.1, 0.071], [0, 0.08, 0.0775]], [0.0095, 0.007]), 0.012);
  form.pair(skull, skull, (own) => {
    const b = own.placed(FACE_AT, [0, 0, 0], FACE_SIZE);
    b.hide(ellipsoid(0.0545, 0.0565, 0.0485, 0.0185, 0.0145, 0.0195), 0.013);
    b.hide(strand(smoothed([[0.0625, 0.0585, 0.035], [0.0735, 0.0555, 0.012], [0.0725, 0.0515, -0.014]], 3),
      [0.0092, 0.0068, 0.0092]), 0.006);
    b.hide(ellipsoid(0.0715, 0.0505, -0.017, 0.0088, 0.0098, 0.0108), 0.006);
    b.hide(strand(smoothed(BROW, 3), [0.0072, 0.0094, 0.0096, 0.0088, 0.0078]), 0.009);
    b.hide(strand(smoothed([BROW[4], [0.0665, 0.073, 0.0435], [0.0605, 0.061, 0.0475]], 3), [0.0084, 0.0078, 0.009]),
      0.009);
    for (const { at } of rowPlaces(UPPER, 6)) {
      b.hide(strand([[at.x, at.y + 0.001, at.z + 0.0012], [at.x * 0.92, at.y + 0.013, at.z - 0.004]],
        [0.0046, 0.0026]), 0.003);
    }
    b.cut(ellipsoid(0.0925, 0.082, 0.004, 0.0125, 0.02, 0.028), 0.016);
  }, BONE);
}

/** The skull on its joint. */
export function skullForm({ root, skull }: CantorRig): BodyForm {
  const form = new BodyForm(root, [skull]);
  Object.assign(form, { wholeSize: true, size: 1.15, darkest: 0.66 });
  aged(form, 5);
  bare(form, skull);
  const face = form.on(skull, BONE).placed(FACE_AT, [0, 0, 0], FACE_SIZE);
  form.pair(skull, skull, (own) => {
    const b = own.placed(FACE_AT, [0, 0, 0], FACE_SIZE);
    const orbit = b.placed(ORBIT.at, [0, ORBIT.turned, -0.12]);
    orbit.cut(ellipsoid(0, 0, 0.02, 0.0222, 0.0215, 0.043), 0.0035)
      .stain(ellipsoid(0, 0, 0.012, 0.0237, 0.023, 0.047), SOCKET, 0.0028);
    // its nose, half an upturned heart
    const nostril = b.placed([0.0052, 0.0575, 0.0745], [0, 0, 0.24]);
    nostril.cut(ellipsoid(0, 0, 0, 0.0062, 0.0142, 0.017), 0.002)
      .stain(ellipsoid(0, 0, 0, 0.007, 0.015, 0.0185), DARK, 0.0028);
  }, BONE);
  // the roof of its mouth, and the dark behind its teeth
  face.stain(ellipsoid(0, 0.016, 0.026, 0.029, 0.015, 0.04), DARK, 0.004);
  face.stain(ellipsoid(0, 0.024, 0.074, 0.042, 0.0022, 0.05), GRISTLE, 0.002);
  return form;
}

/** Its lower jaw on its hinge: a wall of bone from the teeth down to a square chin, its foot rising to a corner under
 *  the ear, and a plate up from that to the hinge. */
export function jawForm({ root, jaw }: CantorRig): BodyForm {
  const form = new BodyForm(root, [jaw]);
  Object.assign(form, { wholeSize: true, size: 1.15, darkest: 0.66 });
  aged(form, 5);
  const at = HINGE.map((v) => -v * FACE_SIZE) as Vec3Tuple;
  const middle = form.on(jaw, BONE).placed(at, [0, 0, 0], FACE_SIZE);
  middle.hide(ellipsoid(0, -0.0365, 0.0665, 0.0215, 0.0098, 0.0115), 0.009);
  form.pair(jaw, jaw, (own) => {
    const b = own.placed(at, [0, 0, 0], FACE_SIZE);
    const wall = (points: Vec3Tuple[], r: number[], blend: number): void =>
      { b.hide(strand(smoothed(points, 3), r), blend); };
    wall([...LOWER.map(([x, y, z]): Vec3Tuple => [x, y - 0.0045, z - 0.0045]), [0.0435, 0.0005, 0.018]],
      [0.0082, 0.0078, 0.0072], 0.005);
    wall([[0, -0.0235, 0.0705], [0.0155, -0.023, 0.0665], [0.029, -0.0185, 0.0515], [0.041, -0.011, 0.0265],
      [0.049, -0.002, 0.007]], [0.0088, 0.0084, 0.0078], 0.009);
    wall([[0, -0.0355, 0.0685], [0.0155, -0.0345, 0.0645], [0.0285, -0.0275, 0.048], [0.041, -0.017, 0.022],
      [0.0505, -0.0045, 0.002]], [0.0092, 0.0088, 0.0078, 0.0078], 0.009);
    for (const { at: root } of rowPlaces(LOWER, 6)) {
      b.hide(strand([[root.x, root.y + 0.001, root.z + 0.0008], [root.x * 0.95, root.y - 0.012, root.z - 0.0042]],
        [0.0043, 0.0025]), 0.003);
    }
    b.placed([0.0525, 0.011, 0.0035], [0.24, 0, -0.12]).hide(ellipsoid(0, 0, 0, 0.0068, 0.027, 0.0165), 0.009);
    b.hide(strand([[0.0545, 0.016, -0.003], [0.0585, 0.034, -0.008]], [0.0072, 0.0066]), 0.006);
    b.hide(ellipsoid(0.0585, 0.0375, -0.0085, 0.0092, 0.0078, 0.0085), 0.004);
    b.stain(ellipsoid(0, -0.008, 0.02, 0.03, 0.014, 0.043), DARK, 0.006);
  }, BONE);
  return form;
}

const onFace = (geometry: Geometry): Geometry => geometry.scale(FACE_SIZE, FACE_SIZE, FACE_SIZE).translate(...FACE_AT);

/** The upper teeth, on the skull's joint. */
export const upperTeeth = (): Geometry => onFace(teeth({
  along: UPPER, count: 6, size: [0.0114, 0.0192, 0.0092], back: 0.84, up: -1, uneven: 0.1, seed: 5,
}, TOOTH));
/** The lower teeth, on the jaw's. */
export const lowerTeeth = (): Geometry => teeth({
  along: LOWER, count: 6, size: [0.0106, 0.0155, 0.0086], back: 0.86, up: 1, uneven: 0.12, seed: 12,
}, TOOTH).translate(-HINGE[0], -HINGE[1], -HINGE[2]).scale(FACE_SIZE, FACE_SIZE, FACE_SIZE);

/** The left eye: a small warm light far in its socket, dying out into the socket's brown. */
export function eyeLight(): Geometry {
  const [x, y, z] = ORBIT.at;
  const inside = -0.004;
  return onFace(eyeball({ r: 0.0054, iris: 1.15, pupil: 0, glint: 0,
    parts: emberParts([1, 0.86, 0.6], [0.62, 0.26, 0.05]) })
    .rotateY(ORBIT.turned * 0.5).translate(x - 0.002, y - 0.001, z + inside));
}

/** the crack over its left temple: each point's turn round the skull (0 ahead, more to its left) and its height (rad)
 *  */
const CRACKED: [number, number][] = [[0.95, 0.62], [1.0, 0.5], [0.93, 0.42], [0.99, 0.32], [0.9, 0.22], [0.93, 0.12],
  [0.84, 0.03]];
const BRANCH: [number, number][] = [[0.93, 0.42], [1.06, 0.36], [1.12, 0.27], [1.22, 0.24]];

/** The crack, lying on the bone, on the skull's joint. */
export function cracks(rig: CantorRig): Geometry[] {
  const form = new BodyForm(rig.root, [rig.skull]);
  form.wholeSize = true;
  bare(form, rig.skull);
  const field = form.field();
  const [ox, oy, oz] = [0, 0.1, -0.01].map((v, i) => v * FACE_SIZE + FACE_AT[i]);
  const base = rig.root.worldToLocal(rig.skull.getWorldPosition(new Vec3()));
  const on = ([turn, up]: [number, number]): Vec3 => {
    const way = new Vec3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    let far = 0.42;
    while (far > 0.05 && field(base.x + ox + way.x * far, base.y + oy + way.y * far,
      base.z + oz + way.z * far) > 0) far -= 0.002;
    return new Vec3(ox, oy, oz).addScaledVector(way, far + 0.002);
  };
  return [CRACKED, BRANCH].map((points, i) => (
    tinted(taperTube(points.map(on), (t) => (i ? 0.0032 : 0.0052) * (1 - 0.6 * t), points.length * 2, 4), CRACK)
  ));
}
