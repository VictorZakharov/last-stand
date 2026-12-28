// The Hollow Colossus's body (m, before its scale): the Brute's bulk in charcoal rock chipped into facets, a geode open
// in its chest, a few cracks at its bends with violet light in them.
import { Vec3, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { digit } from '../../../form/digits';
import { met } from '../../../form/laid';
import { atRest } from '../../../form/pieces';
import { facetsOf } from '../../../form/plates';
import { cutSeam, seamOn, type Seam } from '../../../form/seams';
import { strand } from '../../../form/strand';
import type { Joints } from '../../../rig';
import { noise3 } from '../../../shapes';
import { ellipsoid } from '../../../sdf';
import type { Field } from '../../../surfaceNets';
import { giantOf } from '../../brute/body';
import type { FoeFace } from '../../../foeFace';
import { headOf } from './head';
import { HOLLOW, LIT_CRACK, LIT_STONE, NAIL, PALE_STONE, STONE } from './tones';

/** the geode in its chest (the chest's space): the middle of its mouth, and how far it's hollowed out from there */
export const GEODE = { at: [-0.02, 0.035, 0.225] as Vec3Tuple, half: [0.132, 0.147, 0.19] as Vec3Tuple };
/** its belt's middle over its spine's joint (m) */
export const BELT = 0.015;

const [BLOCKS, CHIPS, FACETS] = [facetsOf(0.15, 11), facetsOf(0.075, 5), facetsOf(0.044, 23)];
const GRAIN = noise3(41);

/** How far its rock lies in at a point: great facets, and lesser ones on them; `rough` a share. */
const chipped = (x: number, y: number, z: number, rough: number): number => (
  (0.026 - BLOCKS(x, y, z)) * rough + (0.013 - CHIPS(x, y, z)) * (0.22 + 0.13 * rough)
);

/** the four fingers: where each knuckle is across the hand (m), its splay, its radius and its bones' share of the
 *  longest's */
const FINGERS: [x: number, splay: number, r: number, long: number][] = [
  [-0.124, -0.05, 0.0385, 0.97], [-0.04, -0.015, 0.0395, 1.03], [0.044, 0.03, 0.0385, 0.98], [0.122, 0.09, 0.034, 0.84],
];
/** A great loose fist, four thick fingers held apart and a thumb across before them. */
function hand(brush: Brush): void {
  const b = brush.placed([0, 0, 0], [0, 1.15, 0]).in(STONE);
  const tones = { skin: STONE, joint: STONE, nail: NAIL };
  b.hide(ellipsoid(0, -0.1, 0.004, 0.156, 0.098, 0.058), 0.03);
  b.hide(ellipsoid(-0.098, -0.078, -0.024, 0.062, 0.078, 0.056), 0.03);
  const claw = { long: 0.02, r: 0.019, drop: 0.002 };
  for (const [x, splay, r, long] of FINGERS) {
    digit(b, {
      from: [x, -0.168, 0], way: [splay, -1, 0], bones: [0.11, 0.085, 0.062].map((bone) => bone * long), r,
      bend: [0.6, 1.28, 0.98], claw, waist: 0.93, knuckle: 1.07, taper: 0.95, soft: 0.004,
    }, tones);
  }
  digit(b, {
    from: [-0.132, -0.068, -0.03], way: [-0.44, -0.68, -0.6], bones: [0.088, 0.072, 0.054], r: 0.043,
    bend: [0, 0.42, 0.55], claw, waist: 0.93, knuckle: 1.07, taper: 0.95, soft: 0.006,
  }, tones);
}

/** Its legs: a thigh in blocks over a kneecap like a boulder, a shin that widens to a great foot of three stone toes. */
function legOf(form: BodyForm, side: 1 | -1, [thigh, knee, ankle]: [Node, Node, Node]): void {
  form.sided(thigh, side, STONE, (b) => {
    b.hide(strand([[0.02, 0.0, 0], [0.045, -0.2, 0.01], [0.03, -0.4, 0]], [0.165, 0.158, 0.118]), 0.05);
    b.hide(ellipsoid(0.055, -0.17, 0.07, 0.115, 0.16, 0.1), 0.02);
    b.hide(ellipsoid(0.07, -0.16, -0.05, 0.11, 0.17, 0.1), 0.03);
  });
  form.sided(knee, side, STONE, (b) => {
    b.hide(ellipsoid(0.03, 0.012, 0.062, 0.108, 0.092, 0.088), 0.014);
    b.hide(strand([[0.03, 0, -0.005], [0.042, -0.14, -0.02], [0.03, -0.33, -0.01]], [0.112, 0.146, 0.138]), 0.03);
    b.hide(ellipsoid(0.085, -0.15, 0.0, 0.082, 0.13, 0.1), 0.014);
  });
  form.sided(ankle, side, STONE, (b) => {
    b.hide(ellipsoid(0.03, -0.01, -0.02, 0.152, 0.105, 0.142), 0.03);
    b.hide(strand([[0.03, -0.01, 0.02], [0.034, -0.045, 0.14]], [0.135, 0.105]), 0.03);
    for (const [x, ahead, r] of [[-0.072, 0.206, 0.062], [0.032, 0.226, 0.06], [0.13, 0.192, 0.056]]) {
      b.in(NAIL).hide(ellipsoid(x, -0.048, ahead, r, r * 0.96, r * 1.05), 0.006);
      b.in(PALE_STONE).hide(ellipsoid(x * 0.96, -0.03, ahead - 0.05, r * 1.06, r * 1.1, r), 0.012);
    }
    b.cut(ellipsoid(0, -8.1, 0, 14, 8, 14), 0.004);
  });
}

/** Its cracks, by the joint whose space each is in (its left side, mirrored). */
const crack = (about: Vec3Tuple, r: number, ...points: [turn: number, y: number][]): Seam => (
  { about, reach: 0.6, r, points, sharp: true }
);
const [ARM, FORE, THIGH, SHIN, TRUNK]: Vec3Tuple[] =
  [[0.04, 0, 0], [0.03, 0, 0], [0.03, 0, 0], [0.02, 0, 0], [0, 0, -0.02]];
export const SEAMS: Record<'arm' | 'fore' | 'thigh' | 'shin' | 'foot' | 'back' | 'breast', Seam[]> = {
  arm: [
    crack(ARM, 0.0155, [1.15, -0.13], [0.85, -0.2], [0.45, -0.25], [0.0, -0.31], [-0.5, -0.325]),
    crack(ARM, 0.0115, [0.85, -0.2], [1.2, -0.27], [1.7, -0.29]),
    crack(ARM, 0.0105, [0.45, -0.25], [0.3, -0.18], [-0.05, -0.12]),
    crack(ARM, 0.0125, [2.4, -0.12], [2.65, -0.2], [3.0, -0.25], [3.3, -0.33]),
  ],
  fore: [
    crack(FORE, 0.0125, [1.2, -0.03], [1.5, -0.09], [1.35, -0.15], [1.65, -0.2]),
    crack(FORE, 0.0105, [1.5, -0.09], [2.0, -0.12]),
    crack(FORE, 0.012, [-0.2, -0.04], [0.15, -0.1], [-0.05, -0.17], [0.2, -0.21]),
    crack(FORE, 0.0105, [0.15, -0.1], [0.6, -0.12]),
    crack(FORE, 0.012, [-2.9, -0.03], [-2.55, -0.1], [-2.85, -0.17]),
  ],
  thigh: [
    crack(THIGH, 0.0165, [-0.6, -0.17], [-0.2, -0.265], [0.12, -0.3], [0.5, -0.245], [0.95, -0.2]),
    crack(THIGH, 0.012, [0.12, -0.3], [-0.02, -0.355], [0.1, -0.4]),
    crack(THIGH, 0.011, [0.5, -0.245], [0.62, -0.31], [1.0, -0.35]),
    crack(THIGH, 0.0125, [2.3, -0.12], [2.7, -0.2], [2.5, -0.28], [2.9, -0.35]),
  ],
  shin: [
    crack(SHIN, 0.012, [0.75, -0.09], [0.35, -0.15], [0.5, -0.22], [0.15, -0.27]),
    crack(SHIN, 0.0105, [0.35, -0.15], [-0.05, -0.17]),
    crack(SHIN, 0.0125, [2.4, -0.06], [2.85, -0.13], [2.6, -0.2], [2.95, -0.27]),
  ],
  foot: [crack([0.01, 0, 0.02], 0.0105, [0.6, 0.05], [0.95, 0.0], [1.3, -0.035])],
  back: [
    crack(TRUNK, 0.0135, [2.6, 0.1], [2.4, 0.02], [2.65, -0.07], [2.4, -0.15]),
    crack(TRUNK, 0.011, [2.4, 0.02], [2.05, -0.03]),
  ],
  breast: [
    crack(TRUNK, 0.0145, [0.66, 0.03], [0.86, -0.03], [1.05, 0.03], [1.3, -0.03]),
    crack(TRUNK, 0.0115, [0.86, -0.03], [0.8, -0.12], [1.0, -0.2]),
    crack(TRUNK, 0.0125, [0.92, 0.1], [1.06, 0.19], [1.35, 0.2]),
    crack(TRUNK, 0.0115, [0.4, -0.13], [0.5, -0.19], [0.3, -0.24]),
  ],
};
/** the joints each lies on, its left and its right */
export const seamJoints = (j: Joints): [keyof typeof SEAMS, Node, Node, Node[]][] => [
  ['arm', j.shoulderL, j.shoulderR, [j.shoulderL, j.elbowL]], ['fore', j.elbowL, j.elbowR, [j.shoulderL, j.elbowL]],
  ['thigh', j.thighL, j.thighR, [j.thighL, j.kneeL]], ['shin', j.kneeL, j.kneeR, [j.thighL, j.kneeL]],
  ['foot', j.ankleL, j.ankleR, [j.kneeL, j.ankleL]], ['back', j.chest, j.chest, [j.hips, j.spine, j.chest]],
  ['breast', j.chest, j.chest, [j.hips, j.spine, j.chest]],
];

/** A crack as it lies on the body, in its joint's space. */
export interface LaidSeam { line: Vec3Tuple[]; r: number; about: Vec3Tuple }
export type LaidSeams = Map<keyof typeof SEAMS, LaidSeam[]>;

/** Its body whole, and where its cracks lie. */
export function colossusForm(j: Joints, bones: Node[], face: FoeFace): { form: BodyForm; seams: LaidSeams } {
  const form = giantOf(j, bones, face, { stone: STONE, pale: PALE_STONE, nail: NAIL, head: headOf, hand, leg: legOf, trueSize: true });
  Object.assign(form, rockOf(j));
  // (its waist as wide over its belt's height, for the belt to lie close)
  form.on(j.spine, STONE).hide(ellipsoid(0, 0, 0, 0.324, 0.17, 0.224), 0.02);
  const seams: LaidSeams = new Map();
  for (const [part, left, right, under] of seamJoints(j)) {
    const field = form.fieldOn(under);
    const [at] = atRest(j.root, left);
    const laid = SEAMS[part].map((seam) => ({ line: seamOn(field, seam, at), r: seam.r, about: seam.about }));
    seams.set(part, laid);
    form.pair(left, right, (b) => {
      // (the rock by a crack takes its light)
      for (const { line, r } of laid) b.stain(strand(line, [r * 3.6, r * 3.6]), LIT_STONE, r * 3.4, true);
      for (const { line, r } of laid) cutSeam(b, line, r, LIT_CRACK, true);
    });
  }
  const [chest] = atRest(j.root, j.chest);
  openGeode(form.on(j.chest, STONE), form.fieldOn([j.hips, j.spine, j.chest]), chest);
  return { form, seams };
}

/** How its rock is chipped and mottled, in its root's space at rest: its bulk in great blocks, its face in small facets
 *  clear of its eyes and its mouth, its hands, its toes and what its iron and its belt lie on smoother. */
export function rockOf(j: Joints): Pick<BodyForm, 'lumps' | 'mottle'> {
  const [wrist, head, spine] = atRest(j.root, j.handL, j.head, j.spine);
  const faceAt = (x: number, y: number, z: number): number => (
    smooth(0.31, 0.25, Math.hypot(x, y - head.y - 0.08, z - head.z - 0.04))
  );
  const roughAt = (x: number, y: number, z: number): number => {
    const aside = Math.abs(x);
    const hands = smooth(0.2, 0.27, aside) * smooth(wrist.y + 0.2, wrist.y + 0.12, y) * smooth(0.17, 0.24, y);
    const toes = smooth(0.17, 0.12, y) * smooth(0.1, 0.16, z);
    const waist = 0.8 * smooth(0.12, 0.07, Math.abs(y - spine.y - BELT)) * smooth(0.42, 0.36, aside);
    return 1 - 0.9 * Math.max(hands, toes, waist);
  };
  const faceChips = (x: number, y: number, z: number): number => {
    const aside = Math.abs(x);
    const eye = smooth(0.034, 0.066, Math.hypot(aside - 0.064, y - head.y - 0.09, z - head.z - 0.15));
    const mouth = smooth(0.014, 0.045, Math.abs(y - head.y + 0.006));
    return (0.009 - FACETS(aside, y, z)) * 0.95 * eye * (0.25 + 0.75 * mouth);
  };
  return {
    lumps: (x, y, z) => {
      const face = faceAt(x, y, z);
      return (face < 1 ? (1 - face) * chipped(x, y, z, roughAt(x, y, z)) : 0)
        + (face > 0 ? face * faceChips(x, y, z) : 0);
    },
    mottle: (x, y, z, out) => {
      // (each facet catches the light its own way, its edges chipped paler)
      const face = faceAt(x, y, z);
      const edge = face > 0.5 ? 34 * Math.max(0, FACETS(Math.abs(x), y, z) - 0.0085)
        : 14 * Math.max(0, CHIPS(x, y, z) - 0.013);
      const light = 0.8 + 0.36 * GRAIN(x * 9, y * 9, z * 9) + edge;
      out.set(light, light, light);
    },
  };
}

/** The hollow broken open in its chest, a lip of broken blocks round it standing proud of the chest there. */
function openGeode(b: Brush, field: Field, chest: Vec3): void {
  const { at, half } = GEODE;
  const blocks = 12;
  for (let k = 0; k < blocks; k++) {
    const turn = ((k + 0.25 * Math.sin(k * 5.1)) / blocks) * Math.PI * 2;
    const [x, y] = [at[0] + Math.cos(turn) * (half[0] + 0.024), at[1] + Math.sin(turn) * (half[1] + 0.024)];
    const on = met(field, new Vec3(x, y, 0.7).add(chest), new Vec3(x, y, 0).add(chest));
    const out = (on ? on.z - chest.z : at[2]) - 0.006 + 0.008 * Math.sin(k * 2.7);
    b.in(k % 3 ? STONE : PALE_STONE).placed([x, y, out], [0.2 * Math.sin(k * 1.9), 0.2 * Math.sin(k * 3.3), turn])
      .hide(ellipsoid(0, 0, 0, 0.044 + 0.008 * Math.sin(k * 4.1), 0.053, 0.034), 0.006);
  }
  b.cut(ellipsoid(at[0], at[1], at[2] + 0.02, ...half), 0.004);
  b.stain(ellipsoid(at[0], at[1], at[2] - 0.022, half[0] * 1.06, half[1] * 1.06, half[2] * 1.03), HOLLOW, 0.012);
}
