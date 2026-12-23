// The Elder Thornheart's body (m, before its scale): the Hulk's wound roots, a round hollow its heart hangs in, feet that
// spread into the earth as a tree's do, and threads of sap showing between the roots of its limbs.
import type { Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../../form/bodyForm';
import { basket, braid, wound } from '../../../form/braid';
import { atRest } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { cutSeam, seamOn, type Seam } from '../../../form/seams';
import { smoothed, strand } from '../../../form/strand';
import type { Joints } from '../../../rig';
import { ellipsoid } from '../../../sdf';
import { noise3 } from '../../../shapes';
import { treeForm } from '../../barkhulk/body';
import { DARK, INSIDE, MOSS, PALE, ROOTS, WOOD } from '../../barkhulk/tones';
import { headOf } from './head';
import { HEART } from './rig';

/** the hollow its heart hangs in (the chest's space): its middle, its half sizes, and how far before it the hide stands */
export const HOLLOW = { at: [0, ...HEART] as Vec3Tuple, half: [0.152, 0.154, 0.17] as Vec3Tuple, front: 0.29 };

function hollowOf(form: BodyForm, j: Joints): void {
  const { at, half, front } = HOLLOW;
  // the Hulk's roots round its chest and its waist grown stout enough to touch: at its size the gaps between them read
  // as bare skin
  wound(form.on(j.chest, WOOD), basket([0, 0.1, -0.035], [0.385, 0.29, 0.28], {
    count: 13, turns: 0.42, low: -0.85, high: 0.92, r: 0.072,
  }), ROOTS, 0.003);
  wound(form.on(j.spine, WOOD), basket([0, 0.13, 0], [0.285, 0.26, 0.225], {
    count: 11, turns: 0.38, low: -0.8, high: 0.8, r: 0.07, from: 0.03,
  }), ROOTS, 0.003);
  // and slimmer ones proud of them, a dark furrow either side: broad roots alone lay as smooth as a hide
  wound(form.on(j.chest, WOOD), basket([0, 0.1, -0.035], [0.436, 0.31, 0.332], {
    count: 10, turns: 0.5, low: -0.88, high: 0.86, r: 0.042, from: 0.03,
  }), [PALE, DARK, WOOD, PALE, WOOD], 0.003);
  wound(form.on(j.spine, WOOD), basket([0, 0.13, 0], [0.326, 0.27, 0.268], {
    count: 9, turns: 0.44, low: -0.8, high: 0.8, r: 0.038, from: 0.06,
  }), [WOOD, PALE, DARK, WOOD, PALE], 0.003);
  // (none of them before its heart)
  form.on(j.chest, WOOD).cut(ellipsoid(0, at[1], front + 0.13, half[0] * 1.4, half[1] * 1.4, 0.13), 0.02);
  const ring = (round: number, out: number, z: number): Vec3Tuple => (
    [Math.sin(round) * half[0] * out, at[1] + Math.cos(round) * half[1] * out, z - 0.05 * Math.sin(round) ** 2]
  );
  form.pair(j.chest, j.chest, (b) => {
    // two roots round it, one within the other
    b.in(PALE).hide(strand(Array.from({ length: 9 }, (_, k) => ring((k / 8) * Math.PI, 1.05, front)), [0.03, 0.036, 0.028]), 0.01);
    b.in(WOOD).hide(strand(Array.from({ length: 9 }, (_, k) => ring((k / 8) * Math.PI, 1.3, front - 0.03)), [0.03, 0.034, 0.03]), 0.012);
    // and others out from them over its flanks
    wound(b, [
      strand(smoothed([[0.1, -0.13, 0.225], [0.22, -0.16, 0.16], [0.31, -0.08, 0.06]], 3), [0.03, 0.038]),
      strand(smoothed([[0.17, -0.06, 0.225], [0.29, -0.03, 0.14], [0.36, 0.06, 0.02]], 3), [0.03, 0.04]),
    ], ROOTS, 0.01);
  }, WOOD);
  // its neck, up out of its shoulders to its raised head
  form.on(j.neck, WOOD).hide(strand(smoothed([[0, -0.24, -0.16], [0, -0.1, -0.1], [0, 0.06, -0.03]], 3), [0.2, 0.17, 0.125]), 0.06);
  form.on(j.chest, WOOD).cut(ellipsoid(...at, ...half), 0.012)
    .stain(ellipsoid(at[0], at[1], at[2] - 0.045, half[0] * 1.02, half[1] * 1.02, half[2]), INSIDE, 0.012);
}

/** A foot's roots: the way each goes (rad, from ahead towards the outside), how far (m) and how thick. */
const TOES: [turn: number, long: number, r: number][] = [
  [-1.25, 0.25, 0.034], [-0.68, 0.31, 0.042], [-0.12, 0.34, 0.046], [0.42, 0.34, 0.044], [0.98, 0.32, 0.04], [1.65, 0.27, 0.036], [2.6, 0.22, 0.036],
];
function footOf(b: Brush): void {
  b.hide(ellipsoid(0, 0.0, -0.005, 0.118, 0.1, 0.118), 0.03);
  TOES.forEach(([turn, long, r], i) => {
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const bent = (i % 2 ? 1 : -1) * 0.02;
    b.in([PALE, WOOD, PALE, DARK][i % 4]).hide(strand(smoothed([
      [s * 0.07, 0.1, c * 0.07], [s * 0.115, 0.0, c * 0.115], [s * long * 0.62 + c * bent, -0.062, c * long * 0.62 - s * bent], [s * long, -0.096, c * long],
    ], 3), [r * 0.95, r * 1.1, r, r * 0.78, r * 0.3]), 0.012);
  });
  b.cut(ellipsoid(0, -8.1, 0, 14, 8, 14), 0.004);
}

/** The roots of its forearm wound on over its wrist, each where the forearm's own leaves it, and on over the back of
 *  its hand and its palm to its knuckles: they ended at the wrist as a sleeve does, on a hand as smooth as a glove. */
function handRoots(b: Brush): void {
  wound(b, braid({
    along: [[0.01, 0.11, 0.005], [0, 0, 0], [0, -0.1, 0.008]], radii: [0.137, 0.115, 0.104],
    count: 6, turns: 0.3, from: 0.591, thick: 0.36,
  }), ROOTS, 0.004);
  // (in the hand's own space: `arm`, barkhulk/body.ts)
  const own = b.placed([0, 0, 0], [0, 1.15, 0], 2.85);
  const back = [-0.031, -0.011, 0.011, 0.03].map((x, i) => strand(smoothed([
    [x * 0.75 - 0.006, 0.022, 0.02], [x * 0.85, -0.022, 0.0165], [x * (0.98 + i * 0.01), -0.07, 0.0085],
  ], 3), [0.0125, 0.0115, 0.0085]));
  const palm = [-0.02, 0.004, 0.026].map((x) => strand(smoothed([
    [x * 0.7, 0.02, -0.022], [x + 0.004, -0.02, -0.0145], [x * 1.05, -0.06, -0.0085],
  ], 3), [0.0125, 0.0115, 0.007]));
  wound(own, [...back, ...palm], [PALE, WOOD, DARK, PALE, WOOD, DARK, WOOD], 0.0016);
}

/** The threads of sap between its roots, by the joint whose space each is in (its left side, mirrored). */
const SAP: Record<'arm' | 'fore' | 'thigh' | 'shin' | 'back', Seam[]> = {
  arm: [
    { about: [0.01, 0, 0], reach: 0.4, r: 0.004, points: [[0.3, -0.12], [0.5, -0.2], [0.6, -0.3], [0.85, -0.38]] },
    { about: [0.01, 0, 0], reach: 0.4, r: 0.0035, points: [[1.5, -0.1], [1.7, -0.19], [1.75, -0.28]] },
  ],
  fore: [
    { about: [0.01, 0, 0], reach: 0.4, r: 0.004, points: [[0.7, -0.06], [0.95, -0.15], [1.0, -0.24], [1.3, -0.33]] },
    { about: [0.01, 0, 0], reach: 0.4, r: 0.0035, points: [[-0.35, -0.12], [-0.1, -0.2], [-0.05, -0.3]] },
  ],
  thigh: [
    { about: [0, 0, 0], reach: 0.4, r: 0.004, points: [[-0.2, -0.12], [0.05, -0.2], [0.1, -0.3]] },
    { about: [0, 0, 0], reach: 0.4, r: 0.0035, points: [[1.0, -0.1], [1.2, -0.2], [1.25, -0.28]] },
  ],
  shin: [{ about: [0, 0, 0], reach: 0.4, r: 0.0035, points: [[0.35, -0.08], [0.55, -0.16], [0.6, -0.26]] }],
  back: [{ about: [0, 0, -0.02], reach: 0.6, r: 0.006, points: [[2.5, 0.16], [2.7, 0.05], [2.75, -0.08]] }],
};
export const sapJoints = (j: Joints): [keyof typeof SAP, Node, Node, Node[]][] => [
  ['arm', j.shoulderL, j.shoulderR, [j.shoulderL, j.elbowL]], ['fore', j.elbowL, j.elbowR, [j.shoulderL, j.elbowL]],
  ['thigh', j.thighL, j.thighR, [j.thighL, j.kneeL]], ['shin', j.kneeL, j.kneeR, [j.thighL, j.kneeL]],
  ['back', j.chest, j.chest, [j.hips, j.spine, j.chest]],
];
const GRAIN = noise3(83);

/** A thread of sap as it lies on the body, in its joint's space. */
export interface LaidSap { line: Vec3Tuple[]; r: number; about: Vec3Tuple }

/** Its body whole, and where the threads of its sap lie. */
export function thornheartForm(j: Joints, bones: Node[]): { form: BodyForm; sap: Map<keyof typeof SAP, LaidSap[]> } {
  const form = treeForm(j, bones, { head: headOf, hollow: hollowOf, foot: footOf, trueSize: true });
  form.size = 1.3;
  form.darkest = 0.92;
  form.pair(j.handL, j.handR, handRoots, WOOD);
  const [head, hand] = atRest(j.root, j.head, j.handL);
  const onFace = (x: number, y: number, z: number): boolean => (
    z > head.z - 0.02 && y > head.y - 0.1 && Math.abs(x) < 0.2
  );
  const { lumps } = form;
  form.lumps = (x, y, z) => lumps(x, y, z) * (onFace(x, y, z) ? 0.8 : 1.2);
  const grown = [0, 1, 2].map((k) => MOSS[k] / WOOD[k]) as Vec3Tuple;
  form.mottle = (x, y, z, out) => {
    // (its face and its hands clean wood in fine grain: moss on them reads as dirt. No lichen: at its size the Hulk's
    // crusts were pale smears)
    const clean = onFace(x, y, z) || (Math.abs(x) > 0.3 && y < hand.y + 0.03 && y > 0.2);
    const light = clean ? 0.86 + 0.5 * GRAIN(x * 26, y * 40, z * 26) - 0.05
      : 0.68 + 0.5 * GRAIN(x * 9 + 9, y * 4, z * 9) + 0.35 * (GRAIN(x * 40, y * 9 + 5, z * 40) - 0.5);
    const high = Math.max(0, Math.min(0.2, (y - (head.y - 0.28)) * 0.7));
    const patch = GRAIN(x * 6 + 40, y * 6, z * 6) * 0.6 + GRAIN(x * 24, y * 24, z * 24 + 9) * 0.3 + high - 0.57;
    const moss = clean ? 0 : Math.max(0, Math.min(1, patch * 6)) * 0.7;
    const tone = mixed([1, 1, 1], grown, moss);
    out.set(tone[0] * light, tone[1] * light, tone[2] * light);
  };
  const sap = new Map<keyof typeof SAP, LaidSap[]>();
  for (const [part, left, right, under] of sapJoints(j)) {
    const field = form.fieldOn(under);
    const [at] = atRest(j.root, left);
    const laid = SAP[part].map((seam) => ({ line: seamOn(field, seam, at), r: seam.r, about: seam.about }));
    sap.set(part, laid);
    form.pair(left, right, (b) => laid.forEach(({ line, r }) => cutSeam(b, line, r, INSIDE)));
  }
  return { form, sap };
}
