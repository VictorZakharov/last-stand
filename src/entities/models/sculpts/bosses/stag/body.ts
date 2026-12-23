// The Stag of Ash's body (m): a red deer's, deep in the chest and drawn up at the flank, on long legs with the elbow
// against the chest, the hock high; charcoal all over, ash along its back, its cracks open over its shoulders, along its
// belly and on its haunches.
import type { Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BodyForm } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { platesOf } from '../../../form/plates';
import { strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { noise3 } from '../../../shapes';
import { headOf } from './head';
import { BODY_Y, FORE, HIND, LEGS, type StagRig } from './rig';
import { BURNT, CHAR, COAL } from './tones';

/** the charred timber's great blocks, each standing a little prouder or lower than the next */
const BLOCKS = platesOf(0.42, 23);
const COOLED = noise3(83);
const DUSTED = noise3(47);
const LIT = noise3(29);

/** Where its cracks stand open: [place at rest (its left side), reach (m), how far (0 as the timber is, 1 wide)]. */
const HOT: [Vec3Tuple, number, number][] = [
  // (its shoulder and the breast before it, whence they run down the foreleg)
  [[0.62, 3.5, 1.5], 0.85, 0.42], [[0.45, 3.15, 1.85], 0.6, 0.5], [[0.5, 2.6, 1.25], 0.6, 0.22],
  // (along its flank low down, and over its haunch)
  [[0.7, 3.05, 0.35], 0.55, 0.2], [[0.68, 2.95, -0.45], 0.6, 0.26], [[0.7, 3.5, -1.45], 0.8, 0.34], [[0.5, 2.6, -1.35], 0.5, 0.2],
  // (each knee and hock)
  [[0.42, 1.2, 1.4], 0.32, 0.08], [[0.44, 1.35, -1.6], 0.36, 0.12],
];
/** its cheek, under the eye: one thin crack there, its face else shut */
const CHEEK: Vec3Tuple = [0.26, 5.24, 3.05];

const nearly = (at: Vec3Tuple, x: number, y: number, z: number): number => Math.hypot(Math.abs(x) - at[0], y - at[1], z - at[2]);

/** How far its timber's cracks stand open at a point at rest (the first of the mesh's uv). */
export function cracked(x: number, y: number, z: number): [number, number] {
  const face = smooth(1.35, 0.95, Math.hypot(x, y - 5.35, z - 3.3));
  let open = -0.96 - 0.4 * smooth(0.34, 0.66, COOLED(x * 1.3, y * 1.3, z * 1.3)) - 0.5 * face;
  // (some of a hot place's cracks alight and some gone out, never one bright net)
  const lit = 0.15 + 1.25 * smooth(0.42, 0.66, LIT(x * 1.7, y * 1.7, z * 1.7));
  for (const [at, reach, by] of HOT) {
    const off = nearly(at, x, y, z);
    open = Math.max(open, 0.6 * by * lit * smooth(reach, reach * 0.2, off) - 0.9 * smooth(reach * 0.7, reach, off) - 0.6 * smooth(0.6, 0.3, lit));
  }
  open = Math.max(open, 0.16 - 1.2 * smooth(0.12, 0.3, nearly(CHEEK, x, y, z)));
  return [Math.max(-1, open), 0];
}

/** Its body whole. */
export function stagForm(rig: StagRig): BodyForm {
  const { root, body, neck, head, legs } = rig;
  const form = new BodyForm(root, [body, neck, head, ...legs.flat()]);
  Object.assign(form, { size: 2.6, darkest: 0.62 });
  form.bendSoftly(body, neck, head);
  trunkOf(form, body);
  form.on(neck, CHAR)
    .hide(strand([[0, -0.62, -0.55], [0, 0.05, -0.12], [0, 0.75, 0.36], [0, 1.28, 0.74]], [0.6, 0.47, 0.34, 0.27]), 0.2)
    .hide(strand([[0, -0.55, 0.05], [0, 0.2, 0.24], [0, 1.0, 0.66]], [0.42, 0.33, 0.24]), 0.12);
  headOf(form, head);
  legs.forEach((chain, i) => (LEGS[i].hind ? hindLeg : foreLeg)(form, LEGS[i].side, chain));
  form.lumps = (x, y, z) => {
    const block = BLOCKS(x, y, z);
    const fine = y > 4.9 && z > 2.2 ? 0.12 : y < 1.9 ? 0.45 : 1;
    return fine * (block.own - 0.5) * 0.042 * smooth(0, 0.05, block.off);
  };
  form.mottle = (x, y, z, out) => {
    const block = BLOCKS(x, y, z);
    const light = 0.76 + 0.48 * block.own;
    // (ash lies where it can: on its back and its rump, and nowhere else)
    const top = smooth(BODY_Y + 0.52, BODY_Y + 0.92, y) * smooth(1.7, 0.9, z) * smooth(0.52, 0.2, Math.abs(x));
    // (and pale over its brow and down its muzzle's bridge: as dark as the rest, from ahead it had no face)
    const bridge = smooth(5.3, 5.46, y + 0.16 * (z - 3.1)) * smooth(2.75, 3.0, z) * smooth(0.27, 0.12, Math.abs(x));
    const dusted = smooth(0.3, 0.62, DUSTED(x * 3.1, y * 3.1, z * 3.1));
    const ash = 2.3 * top * dusted + 0.95 * bridge * (0.55 + 0.45 * dusted);
    out.set(light + ash, light + ash * 0.98, light + ash * 1.02);
  };
  form.mapped = cracked;
  return form;
}

function trunkOf(form: BodyForm, body: Node): void {
  form.on(body, CHAR)
    // its barrel, its keel rising to the flank, and the deep chest before it
    .hide(ellipsoid(0, 0.16, -0.1, 0.7, 0.74, 1.62), 0.2)
    .hide(ellipsoid(0, 0.0, 1.05, 0.64, 0.92, 0.9), 0.24)
    .hide(ellipsoid(0, -0.06, 1.72, 0.5, 0.86, 0.54), 0.22)
    // its withers over its shoulders, its back's line, its croup
    .hide(strand([[0, 0.72, 1.3], [0, 0.78, 0.75], [0, 0.6, -0.2], [0, 0.66, -1.1], [0, 0.56, -1.75]], [0.3, 0.22, 0.24, 0.27, 0.3]), 0.24)
    .hide(ellipsoid(0, 0.26, -1.55, 0.6, 0.64, 0.68), 0.22)
    // its tail: a deer's scut, held down
    .hide(strand([[0, 0.56, -2.02], [0, 0.42, -2.26], [0, 0.12, -2.38], [0, -0.1, -2.34]], [0.13, 0.15, 0.12, 0.04]), 0.06);
  form.pair(body, body, (b) => {
    // its shoulder blade and the point of its shoulder; its haunch, round and high, and the hip's point
    b.hide(ellipsoid(0.37, 0.16, 1.36, 0.28, 0.7, 0.46), 0.16);
    b.hide(ellipsoid(0.37, -0.3, 1.8, 0.25, 0.36, 0.28), 0.14);
    // the fold of its flank, from its belly to its stifle
    b.hide(ellipsoid(0.34, -0.42, -0.86, 0.2, 0.34, 0.46), 0.2);
    b.hide(ellipsoid(0.4, 0.14, -1.42, 0.33, 0.66, 0.6), 0.18);
    b.hide(ellipsoid(0.36, 0.52, -0.98, 0.17, 0.18, 0.24), 0.14);
    b.hide(ellipsoid(0.26, 0.2, -1.98, 0.26, 0.38, 0.26), 0.16);
  }, CHAR);
}

/** A foreleg: the upper arm in the chest's side, a stout forearm, a flat knee, a slim cannon to its fetlock. */
function foreLeg(form: BodyForm, side: 1 | -1, [upper, fore, cannon]: Node[]): void {
  const [arm, shin, foot] = FORE.bones;
  form.sided(upper, side, CHAR, (b) => {
    b.hide(strand([[0, 0.05, 0], [0.01, -arm * 0.55, 0], [0, -arm, 0]], [0.32, 0.3, 0.235]), 0.16);
    b.hide(ellipsoid(0.03, -0.5, -0.12, 0.2, 0.44, 0.24), 0.14);
    b.hide(ellipsoid(0, -arm - 0.02, -0.1, 0.14, 0.17, 0.16), 0.08);
  });
  form.sided(fore, side, CHAR, (b) => {
    b.hide(strand([[0, 0, 0], [0, -0.35, 0.02], [0, -0.82, 0], [0, -shin, 0]], [0.245, 0.24, 0.162, 0.15]), 0.1);
    b.hide(ellipsoid(0.04, -0.22, 0.02, 0.2, 0.52, 0.29), 0.1);
    b.hide(ellipsoid(0, -shin + 0.05, 0.03, 0.18, 0.18, 0.165), 0.05);
    b.hide(ellipsoid(0, -shin - 0.03, -0.09, 0.09, 0.11, 0.09), 0.05);
  });
  cannonOf(form, side, cannon, foot, 0.13);
}

/** A hind leg: a great thigh out of the haunch, a gaskin narrowing to a tendon, a hock with its point behind. */
function hindLeg(form: BodyForm, side: 1 | -1, [thigh, gaskin, cannon]: Node[]): void {
  const [upper, lower, foot] = HIND.bones;
  form.sided(thigh, side, CHAR, (b) => {
    b.hide(strand([[0, 0.0, -0.05], [0.02, -0.5, -0.04], [0.02, -upper, 0.02]], [0.42, 0.4, 0.27]), 0.22);
    b.hide(ellipsoid(0.04, -0.62, -0.36, 0.23, 0.56, 0.32), 0.2);
    b.hide(ellipsoid(0.03, -upper + 0.04, 0.05, 0.17, 0.2, 0.17), 0.08);
  });
  form.sided(gaskin, side, CHAR, (b) => {
    b.hide(strand([[0.01, 0, 0], [0.02, -0.34, -0.02], [0.01, -0.8, 0], [0, -lower, 0]], [0.26, 0.245, 0.155, 0.15]), 0.12);
    b.hide(ellipsoid(0.03, -0.26, -0.13, 0.17, 0.32, 0.19), 0.1);
    b.hide(strand([[0.01, -0.42, -0.24], [0, -0.85, -0.2], [0, -lower - 0.03, -0.17]], [0.08, 0.05, 0.075]), 0.06);
    b.hide(ellipsoid(0, -lower + 0.02, -0.02, 0.165, 0.2, 0.19), 0.06);
  });
  cannonOf(form, side, cannon, foot, 0.138);
}

/** From a knee or a hock down: the cannon and the sinew behind it, the fetlock with its two dewclaws, the pastern. */
function cannonOf(form: BodyForm, side: 1 | -1, node: Node, long: number, r: number): void {
  const fetlock = -long + 0.2;
  form.sided(node, side, CHAR, (b) => {
    b.hide(strand([[0, 0.02, 0.01], [0, -0.16, 0], [0, fetlock + 0.14, 0], [0, fetlock, 0]], [r * 1.2, r, r * 0.92, r * 1.1]), 0.05);
    b.hide(strand([[0, -0.06, -r * 0.8], [0, fetlock + 0.06, -r * 0.75]], [r * 0.45, r * 0.5]), 0.05);
    b.in(BURNT).hide(ellipsoid(0, fetlock, -0.01, r * 1.22, 0.13, r * 1.25), 0.05);
    b.hide(strand([[0, fetlock, 0.01], [0, -long + 0.02, 0.07]], [r * 1.05, r * 1.25]), 0.05);
    for (const across of [-0.055, 0.055]) {
      b.in(COAL).hide(strand([[across, fetlock - 0.02, -r * 1.15], [across, fetlock - 0.11, -r * 1.35]], [0.045, 0.03]), 0.012);
    }
  });
}
