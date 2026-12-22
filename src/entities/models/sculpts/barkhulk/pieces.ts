// The Barkhide Hulk, built whole on its rig: a grumpy old giant of wound roots, a sawn branch for a nose and a beard of
// moss, antlers and shoulders in oak leaf, ivy at its waist and the glow of its sap in the hollow of its chest.
import { Material, type Geometry, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { eyeball } from '../../form/eyes';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../form/pieces';
import { HOLLOW, treeForm } from './body';
import * as growth from './growth';
import { beard, beardForm, eye, nose } from './head';
import { barkhulkRig, type BarkhulkRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: BarkhulkRig = barkhulkRig(new Material())): Pieces => barkhulkPieces(rig);

/** Its sap, deep in its hollow: a pool of light, hot in the middle and dying out into the hollow's dark (an even glow
 *  there read as a cut of yellow paper). */
const sap = (): Geometry => eyeball({
  r: 1, iris: 0.72, pupil: 0, glint: 0,
  parts: {
    pupil: { tone: [0, 0, 0], glow: 0 }, heart: { tone: [0.4, 0.38, 0.05], glow: 0.85 }, iris: { tone: [0.16, 0.19, 0.012], glow: 0.3 },
    ring: { tone: [0.05, 0.065, 0.006], glow: 0.09 }, white: { tone: [0.02, 0.025, 0.008], glow: 0.02 },
  },
}).scale(HOLLOW.half[0] * 1.05, HOLLOW.half[1] * 1.05, 0.03).translate(0, HOLLOW.at[1], HOLLOW.at[2] - 0.078);

/** The nets of a giant of roots' body, `form` its form: its legs' box reaches `toes` (m) further round its feet than the
 *  Hulk's, its head's `nose` further ahead. */
export function treeNets({ j }: BarkhulkRig, form: (bones: Node[]) => BodyForm, toes = 0, nose = 0): Pieces {
  const trunk = [j.hips, j.spine, j.chest, j.neck];
  const arms = [[j.shoulderL, j.elbowL], [j.shoulderR, j.elbowR]];
  const legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]];
  const bones = [...trunk, j.head, ...arms.flat(), j.handL, j.handR, ...legs.flat()];
  const [head, shoulder, hand, thigh] = atRest(j.root, j.head, j.shoulderL, j.handL, j.thighL);
  const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, cell: number, triangles: number, error: number): FormNet => (
    { on, box: boxOf(low, high, side), net: { cell, triangles, error } }
  );
  const limbs = Object.fromEntries(([1, -1] as const).flatMap((side, i): [string, FormNet][] => [
    [`arm${i}`, net(arms[i], [shoulder.x - 0.22, hand.y + 0.02, -0.24], [shoulder.x + 0.26, shoulder.y + 0.22, 0.24], side, 0.0112, 1850, 0.0045)],
    [`leg${i}`, net(legs[i], [thigh.x - 0.22 - toes, -0.12, -0.24 - toes], [thigh.x + 0.24 + toes, thigh.y + 0.18, 0.3 + toes], side, 0.0112, 2000, 0.0045)],
    [`hand${i}`, net([i ? j.handR : j.handL], [shoulder.x - 0.3, hand.y - 0.5, -0.3], [shoulder.x + 0.3, hand.y + 0.1, 0.26], side, 0.0092, 1000, 0.0035)],
  ]));
  return netPieces('wood', bones, () => form(bones), {
    trunk: net(trunk, [-0.56, 0.6, -0.4], [0.56, 1.78, 0.4], 1, 0.0118, 3400, 0.009), ...limbs,
    head: net([j.head], [-0.24, head.y - 0.14, head.z - 0.18], [0.24, head.y + 0.29, head.z + 0.24 + nose], 1, 0.0072, 3300, 0.002),
  });
}

/** The body of a beard of moss, for its locks to hang over (`long` as many times the Hulk's). */
export function beardNet({ j }: BarkhulkRig, long = 1): Pieces {
  const [head] = atRest(j.root, j.head);
  const beardOf = (): BodyForm => {
    const form = new BodyForm(j.root, [j.head]);
    beardForm(form, j, long);
    return form;
  };
  return netPieces('leaf', [j.head], beardOf, {
    beardBody: {
      on: [j.head], box: boxOf([-0.19, head.y - 0.2 - 0.26 * long, head.z - 0.02], [0.19, head.y + 0.08, head.z + 0.26], 1),
      net: { cell: 0.0125, triangles: 420, error: 0.006 },
    },
  });
}

function barkhulkPieces(rig: BarkhulkRig): Pieces {
  const { j } = rig;
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  const shoulders = { on: j.shoulderL, twin: j.shoulderR };
  return {
    ...treeNets(rig, (bones) => treeForm(j, bones)),
    ...beardNet(rig),
    beard: on('leaf', j.head, () => beard()),
    nose: on('leaf', j.head, nose),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    antlers: on('wood', j.head, growth.antlerWood),
    antlerLeaves: on('leaf', j.head, growth.antlerLeaves),
    saplings: { in: 'wood', ...shoulders, make: growth.saplingWood },
    saplingLeaves: { in: 'leaf', ...shoulders, make: growth.saplingLeaves },
    mantle: on('leaf', j.chest, growth.mantle),
    shoulderMoss: { in: 'leaf', ...shoulders, make: growth.shoulderMoss },
    crownMoss: on('leaf', j.head, growth.crownMoss),
    brackets: on('leaf', j.chest, growth.brackets),
    vine: on('wood', j.hips, growth.vine),
    ivy: on('leaf', j.hips, growth.ivy),
    sap: on('sap', j.chest, sap),
    cage: on('wood', j.chest, growth.cage),
  };
}
