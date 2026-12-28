// The Cinder Brute's body (m, before its scale): a giant of basalt plates split by molten fissures, a barrel chest on
// short pillars of legs, forearms as thick as its thighs, big loose hands, and a low grumpy head: a heavy brow over two
// bright eyes, a flat nose, and a great underlip its tusks stand up from.
import type { Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush, type Tone } from '../../form/bodyForm';
import { strand } from '../../form/strand';
import { smooth } from '../../form/cloth';
import { toe, type DigitTones } from '../../form/digits';
import { looseHand } from '../../form/hands';
import { atRest } from '../../form/pieces';
import { platesOf } from '../../form/plates';
import type { Joints } from '../../rig';
import { noise3 } from '../../shapes';
import { ellipsoid } from '../../sdf';
import type { FoeFace } from '../../foeFace';
import { headOf } from './head';
import { NAIL, PALE_STONE, STONE } from './tones';

const PLATES = platesOf(0.115, 7);

/** How far its rock lies in at a point: its great blocks' own heights; `rough` a share. */
export function rocky(x: number, y: number, z: number, rough: number): number {
  const plate = PLATES(x, y, z);
  return rough * (plate.own - 0.5) * 0.016 * smooth(0, 0.03, plate.off);
}

/** how wide open its crust stands (the first of the mesh's uv, 0 to 1), and round where: its heart, the bends of its
 *  limbs, under its arms; [place at rest (its left side), reach (m), how far open] */
const HOT: [Vec3Tuple, number, number][] = [
  [[0, 1.27, 0.26], 0.27, 0.46], [[0.36, 1.2, 0.1], 0.2, 0.28], [[0.44, 0.99, 0.08], 0.17, 0.3], [[0.44, 0.62, 0.05], 0.15, 0.16],
  [[0.14, 0.42, 0.1], 0.17, 0.28], [[0.14, 0.02, 0.06], 0.13, 0.2], [[0, 1.42, -0.26], 0.3, 0.34], [[0.12, 0.84, 0.14], 0.2, 0.2],
];
/** (and its face, nearly shut: its features are read by their shade) */
const FACE: Vec3Tuple = [0, 1.62, 0.3];
const COOLED = noise3(83);
export const fissured = (x: number, y: number, z: number): [number, number] => {
  // (away from these it has cooled, here more and there less: thin dark cracks, some shut)
  let open = -0.95 * smooth(0.36, 0.72, COOLED(x * 4.2, y * 4.2, z * 4.2));
  open = Math.min(open, -0.62 * smooth(0.31, 0.2, Math.hypot(x - FACE[0], y - FACE[1], z - FACE[2])));
  for (const [at, reach, by] of HOT) {
    open = Math.max(open, by * smooth(reach, reach * 0.15, Math.hypot(Math.abs(x) - at[0], y - at[1], z - at[2])));
  }
  return [open, 0];
};

/** What is its own of a giant built as it is: its tones, its head and its hands (`side` 1 its left). */
export interface GiantLook {
  stone: Tone;
  pale: Tone;
  nail: Tone;
  head: (form: BodyForm, j: Joints, face: FoeFace) => void;
  hand: (b: Brush) => void;
  /** its legs, where they aren't the Brute's */
  leg?: (form: BodyForm, side: 1 | -1, joints: [thigh: Node, knee: Node, ankle: Node]) => void;
  trueSize?: boolean;
}
const BRUTE: GiantLook = {
  stone: STONE, pale: PALE_STONE, nail: NAIL, head: headOf,
  hand: (b) => looseHand(b.placed([0, 0.005, 0], [0, 1.15, 0], 2.4), {
    skin: STONE, nail: NAIL, stout: 2.1, claw: { long: 0.013, r: 0.0068, drop: 0.001 },
  }),
};

/** Its body, whole. */
export function bruteForm(j: Joints, bones: Node[], face: FoeFace): BodyForm {
  const form = giantOf(j, bones, face, BRUTE);
  const [wrist, head] = atRest(j.root, j.handL, j.head);
  form.lumps = (x, y, z) => {
    // (its hands and its face finer than its bulk)
    const fine = (Math.abs(x) > 0.25 && y < wrist.y + 0.02 && y > 0.2) || (Math.abs(x) < 0.17 && y > head.y - 0.05 && z > head.z - 0.02);
    return rocky(x, y, z, fine ? (y > head.y - 0.05 ? 0.62 : 0.4) : 1);
  };
  form.mottle = (x, y, z, out) => {
    const plate = PLATES(x, y, z);
    const light = 0.72 + 0.56 * plate.own;
    out.set(light, light, light);
  };
  form.mapped = fissured;
  return form;
}

/** A giant's bulk on the Brute's rig, smooth: a barrel chest, short pillars of legs, forearms as thick as its thighs. */
export function giantOf(j: Joints, bones: Node[], face: FoeFace, { stone, pale, nail, head, hand: handOf, leg, trueSize = false }: GiantLook): BodyForm {
  const form = new BodyForm(j.root, bones);
  Object.assign(form, { size: 1.6, trueSize });
  form.bendSoftly(j.hips, j.spine, j.chest);
  form.on(j.hips, stone).hide(ellipsoid(0, 0.02, 0, 0.272, 0.15, 0.192), 0.05);
  form.on(j.spine, stone).hide(ellipsoid(0, 0.11, 0.015, 0.338, 0.25, 0.232), 0.06);
  form.pair(j.spine, j.spine, (b) => {
    b.hide(ellipsoid(0.075, 0.2, 0.19, 0.082, 0.05, 0.05), 0.02);
    b.hide(ellipsoid(0.07, 0.105, 0.19, 0.075, 0.048, 0.048), 0.02);
  }, stone);
  form.on(j.chest, stone).hide(ellipsoid(0, 0.1, -0.045, 0.418, 0.25, 0.272), 0.07)
    .hide(ellipsoid(0, 0.33, -0.16, 0.27, 0.18, 0.16), 0.07);
  form.pair(j.chest, j.chest, (b) => {
    b.hide(ellipsoid(0.188, 0.12, 0.158, 0.2, 0.135, 0.11), 0.03);
    b.hide(ellipsoid(0.29, -0.03, -0.04, 0.135, 0.21, 0.165), 0.05);
    b.hide(strand([[0.1, 0.35, -0.03], [0.35, 0.27, -0.03]], [0.14, 0.125]), 0.05);
  }, stone);
  form.on(j.neck, stone).hide(strand([[0, -0.06, -0.12], [0, 0.05, 0.0]], [0.15, 0.115]), 0.05);
  head(form, j, face);
  for (const side of [1, -1] as const) {
    const [shoulder, elbow, hand] = side > 0 ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    const [thigh, knee, ankle] = side > 0 ? [j.thighL, j.kneeL, j.ankleL] : [j.thighR, j.kneeR, j.ankleR];
    form.sided(shoulder, side, stone, (b) => {
      b.hide(ellipsoid(0.045, 0.0, 0, 0.178, 0.182, 0.18), 0.04);
      b.hide(strand([[0.045, -0.1, 0], [0.035, -0.38, 0]], [0.155, 0.128]), 0.05);
      b.hide(ellipsoid(0.055, -0.21, 0.06, 0.118, 0.13, 0.102), 0.03);
      b.hide(ellipsoid(0.07, -0.2, -0.06, 0.11, 0.15, 0.095), 0.03);
      // (the shoulder no iron covers is a crag of its own)
      if (side < 0) b.hide(ellipsoid(0.05, 0.12, 0, 0.13, 0.11, 0.14), 0.02).hide(ellipsoid(0.13, 0.05, 0.05, 0.09, 0.09, 0.1), 0.02);
    });
    form.sided(elbow, side, stone, (b) => {
      b.hide(ellipsoid(0.02, 0, -0.02, 0.128, 0.115, 0.122), 0.04);
      b.hide(strand([[0.025, -0.03, 0.01], [0.032, -0.15, 0.012], [0.0, -0.34, 0.0]], [0.14, 0.168, 0.118]), 0.04);
      b.hide(ellipsoid(0.08, -0.11, 0.035, 0.112, 0.135, 0.115), 0.03);
    });
    form.sided(hand, side, stone, (b) => {
      b.hide(strand([[0, 0.07, 0], [0, -0.01, 0]], [0.11, 0.1]), 0.04);
      handOf(b);
    });
    if (leg) {
      leg(form, side, [thigh, knee, ankle]);
      continue;
    }
    form.sided(thigh, side, stone, (b) => {
      b.hide(strand([[0.012, 0.0, 0], [0.03, -0.2, 0.01], [0.016, -0.4, 0]], [0.168, 0.176, 0.142]), 0.05);
      b.hide(ellipsoid(0.05, -0.17, 0.075, 0.112, 0.16, 0.098), 0.03);
    });
    form.sided(knee, side, stone, (b) => {
      b.hide(ellipsoid(0.012, -0.005, 0.055, 0.112, 0.09, 0.092), 0.025);
      b.hide(strand([[0.012, 0, 0], [0.026, -0.14, -0.018], [0.01, -0.33, 0]], [0.138, 0.166, 0.13]), 0.03);
    });
    form.sided(ankle, side, stone, (b) => footOf(b, { skin: stone, joint: pale, nail }));
  }
  return form;
}

/** A broad foot of rock, its sole 10 cm under its joint. */
function footOf(b: Brush, tones: DigitTones): void {
  b.hide(ellipsoid(0.01, -0.02, -0.01, 0.128, 0.09, 0.122), 0.04);
  b.hide(strand([[0.01, -0.02, 0.03], [0.016, -0.05, 0.145]], [0.116, 0.084]), 0.04);
  for (const [x, ahead, r] of [[-0.09, 0.178, 0.045], [-0.018, 0.196, 0.042], [0.052, 0.19, 0.041], [0.118, 0.164, 0.038]]) {
    toe(b.in(tones.skin), { from: [x * 0.7, -0.045, 0.08], ball: [x, -0.06, ahead], long: 0.055, r, claw: { long: 0.028, r: 0.019, drop: 0.012 } }, tones);
  }
  b.cut(ellipsoid(0, -8.1, 0, 14, 8, 14), 0.004);
}

