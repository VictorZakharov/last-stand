// The Rift Witch's head (m, her head joint's space): a sly little skull with a cat's violet eyes, drawn brows and a small
// grin, two tall horns swept back, a short one either side, and a deep pointed hood of soft folds round it.
import type { Vec3Tuple } from '../../../../engine/api/index.ts';
import { mergeGeometries, Vec3, type Geometry } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { smooth } from '../../form/cloth';
import { eyeRim, frontOf, mirrored, patch, thread, type Spot } from '../../form/drawn';
import { eyeball, eyeParts } from '../../form/eyes';
import { atRest, tinted } from '../../form/pieces';
import { bothSides, spikes } from '../../form/spikes';
import { teeth } from '../../form/teeth';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { noise3, taperTube } from '../../shapes';
import { BONE, DRAWN, HORN, INSIDE, PLUM, STITCH, TOOTH } from './tones';

const TURN = Math.PI * 2;
/** her left eye's opening: its middle on the face (across, up), how wide and high it is (its halves), its outer end
 *  turned back round the head and up; and the ball well behind it, looking out through its middle */
const OPENING = { at: [0.0505, 0.099] as [number, number], half: [0.037, 0.0228] as [number, number], back: 0.52, up: 0.24 };
/** the opening's edge on the face, from its inner corner over the top (across, up): the left one's; the right one's lid is
 *  pressed lower */
const LIDS: [number, number][] = [
  [0.0175, 0.0855], [0.0225, 0.1], [0.034, 0.1105], [0.048, 0.1168], [0.0625, 0.1182], [0.0775, 0.1155], [0.0735, 0.0985],
  [0.0615, 0.0852], [0.0455, 0.0788], [0.028, 0.0803],
];
/** her nose, a skull's: a heart upside down, its left half's outline from the top down (across, up) */
const NOSE: [number, number][] = [[0, 0.0775], [0.0036, 0.0728], [0.0078, 0.0645], [0.0082, 0.0592], [0.0048, 0.0568], [0.0014, 0.0592], [0, 0.0622]];
const EYE = { at: [0.0345, 0.0975, 0.0595] as Vec3Tuple, r: 0.0325, turned: 0.4 };
/** the line her teeth meet on, from the middle out to the corner of her smile (across, up) */
const GRIN: [number, number][] = [[0, 0.034], [0.0155, 0.0355], [0.03, 0.041], [0.042, 0.049], [0.0495, 0.0565]];

/** Her skull before its eyes, nose and mouth are cut: an egg, broad to the smile's corners and small at the chin, its
 *  face nearly upright from the brow to the teeth. */
function egg(j: Joints): BodyForm {
  const form = new BodyForm(j.root, [j.head]);
  form.size = 0.45;
  const face = form.on(j.head, BONE);
  face.hide(ellipsoid(0, 0.133, 0.02, 0.0975, 0.066, 0.083), 0.02).hide(ellipsoid(0, 0.1, 0.028, 0.0865, 0.042, 0.073), 0.024);
  face.hide(ellipsoid(0, 0.048, 0.058, 0.043, 0.029, 0.0435), 0.022).hide(ellipsoid(0, 0.0245, 0.072, 0.019, 0.0125, 0.02), 0.02);
  face.hide(ellipsoid(0, 0.057, 0.03, 0.05, 0.026, 0.052), 0.022);
  form.pair(j.head, j.head, (b) => { b.hide(ellipsoid(0.0475, 0.074, 0.049, 0.029, 0.0205, 0.034), 0.02); }, BONE);
  return form;
}

export function skullForm(j: Joints): BodyForm {
  const form = egg(j);
  const front = frontOf(form, j);
  const eyeAt = front(...OPENING.at).toArray() as Vec3Tuple;
  const smile = GRIN.map(([x, y]) => front(x, y).toArray() as Vec3Tuple);
  form.pair(j.head, j.head, (b) => {
    // the eye's almond, dark within, its line drawn out to a point behind its outer corner
    const eye = b.placed(eyeAt, [-0.02, OPENING.back, OPENING.up]);
    const [wide, high] = OPENING.half;
    eye.cut(ellipsoid(0, 0, 0.013, wide, high, 0.03), 0.0025);
    eye.stain(ellipsoid(0.001, 0.0012, 0.012, wide + 0.0028, high + 0.0032, 0.034), INSIDE, 0.0016);
    // the brow, pressed down over the eye's inner end
    b.hide(strand(smoothed([[0.0165, 0.1085, 0.0985], [0.0305, 0.1165, 0.0985], [0.049, 0.1265, 0.0885], [0.068, 0.1235, 0.066]], 3), [0.0062, 0.0056, 0.005]), 0.009);
    // the dent of half her nose, and the recess her teeth stand in, running out into her smile
    b.cut(strand([[0.0022, 0.0745, 0.1125], [0.0046, 0.0615, 0.1115]], [0.002, 0.0036]), 0.002);
    b.cut(strand(smile, [0.0072, 0.0068, 0.006, 0.0036, 0.0008]), 0.002).stain(strand(smile, [0.0078, 0.0074, 0.0066, 0.0044, 0.0014]), INSIDE, 0.0012);
  }, BONE);
  return form;
}

/** Her closed grin: a row of blunt teeth over a lower one hardly showing. */
export function teethRows(j: Joints): Geometry {
  const front = frontOf(egg(j), j);
  const along = (up: number, back: number): Vec3Tuple[] => GRIN.slice(0, 4).map(([x, y]) => front(x, y + up).toArray() as Vec3Tuple)
    .map(([x, y, z]) => [x, y, z - back]);
  return mergeGeometries([
    teeth({ along: along(0.0058, 0.0042), count: 5, size: [0.0102, 0.0112, 0.009], back: 0.7, up: -1, uneven: 0.08, seed: 4 }, TOOTH),
    teeth({ along: along(-0.0068, 0.0055), count: 5, size: [0.0094, 0.0076, 0.0082], back: 0.7, up: 1, uneven: 0.08, seed: 9 }, TOOTH),
  ])!;
}

/** What's drawn on her skull, each a thread laid on its face: her brows, one lifted, the crack down from her crown, the
 *  corners of her smile. */
export function marks(j: Joints): Geometry {
  const onFace = frontOf(skullForm(j), j);
  const onEgg = frontOf(egg(j), j);
  const drawn = (points: Spot[], r: number, thick: (t: number) => number): Geometry => thread(onFace, points, r, thick, DRAWN);
  /** her eye's dark rim, thick above, drawn out to a point behind its corner; the right one's lid pressed lower */
  const rim = (side: 1 | -1): Geometry => eyeRim(onEgg, {
    lids: LIDS.map(([x, y]): Spot => [x, side < 0 && y > 0.1 ? 0.1 + (y - 0.1) * 0.8 : y]),
    middle: [0.0475, 0.098], inside: 0.0035,
    wide: (_, y) => (y > 0.104 ? 0.0038 : 0.0023),
    flick: (x, y) => {
      const corner = smooth(0.069, 0.0775, x) * smooth(0.1, 0.112, y);
      return [corner * 0.0055, corner * 0.0045];
    },
  }, INSIDE, side);
  const lines: Geometry[] = [
    drawn([[0.002, 0.2], [-0.0015, 0.189], [0.0035, 0.18], [-0.0025, 0.168], [0.0015, 0.157], [-0.001, 0.145], [0.0012, 0.132]], 0.0013, (t) => 1 - 0.7 * t),
    drawn([[0.0035, 0.18], [0.009, 0.175]], 0.0008, (t) => 1 - 0.7 * t),
    patch(onEgg, mirrored(NOSE), [0, 0.0665], INSIDE),
  ];
  // (each thick at the nose, thin at its end; the left one arched high, the right one lower)
  const brows: Record<1 | -1, [number, number][]> = {
    1: [[0.0105, 0.1045], [0.022, 0.1125], [0.036, 0.1265], [0.051, 0.1365], [0.0715, 0.1385]],
    [-1]: [[0.0125, 0.1015], [0.0275, 0.1075], [0.0455, 0.1185], [0.0615, 0.125], [0.0755, 0.124]],
  };
  for (const side of [1, -1] as const) {
    const across = (points: Spot[]): Spot[] => points.map(([x, y]) => [x * side, y]);
    lines.push(drawn(across(brows[side]), 0.0052, (t) => 0.95 - 0.7 * t), rim(side));
    lines.push(drawn(across([[0.0425, 0.0495], [0.049, 0.0565], [0.053, 0.0645]]), 0.0024, (t) => 1 - 0.7 * t));
  }
  return mergeGeometries(lines.map((line) => (line.index ? line.toNonIndexed() : line)))!;
}

/** Her left eye: violet, its pupil a cat's. */
export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 1.04, pupil: 0.32, slit: 0.36, glint: 0.1, parts: eyeParts([0.46, 0.035, 0.52], 0.75, [0.05, 0.01, 0.06]),
}).rotateY(EYE.turned).translate(...EYE.at);

/** Two tall ones off her forehead, up and swept far back; a short one out of the hood either side. */
export const horns = (): Geometry => spikes(bothSides([
  { at: [0.058, 0.132, 0.066], way: [0.13, 1, 0.2], long: 0.42, r: 0.021, hook: [0.075, -0.02, -0.24], curl: [-0.05, -0.12, -0.12], segments: 14, sides: 9, taper: 0.55 },
  { at: [0.112, 0.18, -0.012], way: [0.62, 0.62, -0.4], long: 0.13, r: 0.018, hook: [0.004, 0.028, -0.02], segments: 6, sides: 8, taper: 0.6 },
]), ...HORN);

/** The rolled edge of her hood round her face, a point of it at `turn` from its top (rad): down its sides, then drawn in
 *  behind her neck; `out` and `back` off it (m). */
function hoodEdge(turn: number, out = 0, back = 0): Vec3Tuple {
  const up = (Math.cos(turn) + 1) / 2;
  const down = 1 - up;
  return [
    Math.sin(turn) * (0.123 + out) * (1 - 0.12 * up), -0.05 + (0.199 + 0.05) * up + Math.cos(turn) * out,
    0.05 + 0.006 * up ** 2 - 0.085 * down ** 4 - back,
  ];
}

/** Her hood: a soft bag of thick cloth, its edge a roll round her face, big folds swept back from it to a peak that droops
 *  behind her. */
export function hoodForm(j: Joints): BodyForm {
  const form = new BodyForm(j.root, [j.head]);
  form.size = 0.6;
  const hood = form.on(j.head, PLUM);
  hood.hide(ellipsoid(0, 0.035, -0.055, 0.122, 0.098, 0.092), 0.04).hide(ellipsoid(0, 0.105, -0.035, 0.143, 0.145, 0.108), 0.03).hide(ellipsoid(0, 0.122, -0.1, 0.122, 0.13, 0.085), 0.03);
  hood.hide(strand(smoothed([[0, 0.17, -0.09], [0.004, 0.222, -0.16], [0.01, 0.235, -0.225], [0.02, 0.2, -0.272], [0.026, 0.15, -0.276]], 3), [0.088, 0.07, 0.046, 0.032, 0.013]), 0.035);
  // its folds: each from the edge low on a side, up and back over the side to the foot of the peak
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const low = 0.012 + i * 0.062 + (side > 0 ? 0 : 0.026);
      const wide = [0.126, 0.137, 0.13][i];
      const line = smoothed([
        [side * wide * 0.93, low, 0.028], [side * wide * 1.02, low + 0.028, -0.035], [side * wide * 0.9, low + 0.068, -0.1],
        [side * wide * 0.56, low * 0.72 + 0.12, -0.165], [side * 0.03, 0.18 + i * 0.02, -0.205],
      ], 3);
      hood.hide(strand(line, [0.012, 0.024, 0.029, 0.026, 0.012]), 0.017);
    }
  }
  // (the hollow for her head, its foot open for the bones of her neck)
  hood.cut(ellipsoid(0, 0.076, 0.09, 0.104, 0.112, 0.15), 0.012);
  hood.cut(strand([[0, 0.05, 0.012], [0, -0.16, 0.03]], [0.066, 0.06]), 0.02);
  hood.hide(strand(Array.from({ length: 25 }, (_, i) => hoodEdge((i / 24) * TURN)), [0.0225]), 0.004);
  hood.stain(ellipsoid(0, 0.085, -0.004, 0.112, 0.136, 0.1), INSIDE, 0.012);
  const folds = noise3(23);
  form.lumps = (x, y, z) => (folds(x * 15, y * 21, z * 15) - 0.5) * 0.011;
  return form;
}

/** The running stitch behind the hood's edge. */
export function hoodStitch(j: Joints): Geometry {
  const field = hoodForm(j).field();
  const [head] = atRest(j.root, j.head);
  const onHood = (turn: number): Vec3 => {
    const from = new Vec3(...hoodEdge(turn, 0.06, 0.034));
    const to = new Vec3(...hoodEdge(turn, -0.05, 0.034));
    const at = from.clone();
    for (let t = 0; t < 1 && field(head.x + at.x, head.y + at.y, head.z + at.z) > 0; t += 0.01) at.lerpVectors(from, to, t);
    return at;
  };
  const stitches = 30;
  return mergeGeometries(Array.from({ length: stitches }, (_, i) => {
    const turn = ((i + 0.5) / stitches - 0.5) * TURN * 0.8;
    const line = [-0.055, 0, 0.055].map((by) => onHood(turn + by));
    return tinted(taperTube(line, () => 0.0026, 2, 4), STITCH);
  }))!;
}
