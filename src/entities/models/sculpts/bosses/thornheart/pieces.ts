// The Elder Thornheart, built whole on the Hulk's rig: the oldest of the walking trees, a crown of branches in blossom, an
// old man's face in its bark over a beard of roots and moss, and the heart of the wood alight in a cage of its roots.
import { Material, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import { seamLight } from '../../../form/seams';
import type { Field } from '../../../surfaceNets';
import { POINTED, saplingLeaves, saplingWood } from '../../barkhulk/growth';
import { beardNet } from '../../barkhulk/pieces';
import { sapJoints, thornheartForm } from './body';
import * as growth from './growth';
import { hairMoss, hairRoots, type Worn } from './hair';
import { eye } from './head';
import { thornheartRig, type ThornheartRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: ThornheartRig = thornheartRig(new Material())): Pieces => thornheartPieces(rig);

/** Its body's nets: the Hulk's (barkhulk/pieces.ts), finer where its roots show, its head's box as high as the collars
 *  of its crown and its head in the grain of old wood. */
function bodyNets({ j }: ThornheartRig, bones: Node[], form: () => ReturnType<typeof thornheartForm>['form']): Pieces {
  const [head, shoulder, hand, thigh] = atRest(j.root, j.head, j.shoulderL, j.handL, j.thighL);
  const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, cell: number, triangles: number,
    error: number): FormNet => ({ on, box: boxOf(low, high, side), net: { cell, triangles, error } });
  const limbs = Object.fromEntries(([1, -1] as const).flatMap((side, i): [string, FormNet][] => [
    [`arm${i}`, net(i ? [j.shoulderR, j.elbowR] : [j.shoulderL, j.elbowL], [shoulder.x - 0.22, hand.y + 0.03, -0.24],
      [shoulder.x + 0.26, shoulder.y + 0.22, 0.24], side, 0.0118, 2300, 0.0035)],
    [`leg${i}`, net(i ? [j.thighR, j.kneeR, j.ankleR] : [j.thighL, j.kneeL, j.ankleL],
      [thigh.x - 0.34, -0.12, -0.36], [thigh.x + 0.36, thigh.y + 0.18, 0.42], side, 0.0124, 2200, 0.0045)],
    [`hand${i}`, net([i ? j.handR : j.handL], [shoulder.x - 0.3, hand.y - 0.5, -0.3],
      [shoulder.x + 0.3, hand.y + 0.1, 0.26], side, 0.0092, 1700, 0.0028)],
  ]));
  return {
    ...netPieces('wood', bones, form, {
      trunk: net([j.hips, j.spine, j.chest, j.neck], [-0.56, 0.6, -0.47], [0.56, 1.78, 0.42], 1, 0.0125, 6400, 0.0042),
      ...limbs,
    }),
    ...netPieces('grain', bones, form, {
      head: net([j.head], [-0.26, head.y - 0.14, head.z - 0.2], [0.26, head.y + 0.35, head.z + 0.28], 1, 0.0064,
        4200, 0.0018),
    }),
  };
}

function thornheartPieces(rig: ThornheartRig): Pieces {
  const { j, heart, orbiters } = rig;
  const trunk = [j.hips, j.spine, j.chest, j.neck, j.head];
  const limbs = [j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, j.handL, j.handR, j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR];
  let made: ReturnType<typeof thornheartForm> | null = null;
  const bones = [...trunk, ...limbs];
  const body = (): ReturnType<typeof thornheartForm> => (made ??= thornheartForm(j, bones));
  // (what grows on it lies on its trunk as it is)
  const [hips, spine, head] = atRest(j.root, j.hips, j.spine, j.head);
  const flank = (): Field => body().form.fieldOn([j.hips, j.spine, j.chest]);
  const worn = (): Worn => ({ field: body().form.fieldOn([j.chest, j.neck, j.head]), head });
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  const both = (material: string, left: Node, right: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: left, twin: right, make });
  return {
    ...bodyNets(rig, bones, () => body().form),
    ...beardNet(rig, 1.15),
    hairRoots: on('grain', j.head, () => hairRoots(worn())),
    hairMoss: on('leaf', j.head, () => hairMoss(worn())),
    eyes: both('eye', j.head, j.head, eye),
    crownWood: on('grain', j.head, growth.crownWood),
    crownLeaves: on('leaf', j.head, growth.crownLeaves),
    blossoms: on('sap', j.head, growth.blossoms),
    crownMoss: on('leaf', j.head, growth.crownMoss),
    mantle: on('leaf', j.chest, growth.mantle),
    shoulderMoss: both('leaf', j.shoulderL, j.shoulderR, growth.shoulderMoss),
    shoulderIvy: both('leaf', j.shoulderL, j.shoulderR, growth.shoulderIvy),
    armIvy: both('leaf', j.elbowL, j.elbowR, growth.armIvy),
    saplings: both('grain', j.shoulderL, j.shoulderR, () => saplingWood().translate(0.04, 0.06, 0)),
    saplingLeaves: both('leaf', j.shoulderL, j.shoulderR, () => saplingLeaves(POINTED, 0.085).translate(0.04, 0.06, 0)),
    belt: on('leaf', j.hips, () => growth.belt(growth.waistOf(flank(), hips))),
    skirt: on('leaf', j.hips, () => growth.skirt(growth.waistOf(flank(), hips))),
    brackets: on('leaf', j.spine, () => growth.brackets(flank(), spine)),
    heart: on('heart', heart, growth.heart),
    cage: on('grain', j.chest, growth.cage),
    ...Object.fromEntries(sapJoints(j).map(([part, left, right]) => [
      `sap_${part}`, both('sap', left, right, () => seamLight(body().sap.get(part)!, 0.004, [0.36, 0.38, 0.01], 0.1)),
    ])),
    ...Object.fromEntries(orbiters.map((orbiter, k) => [`thorn${k}`, on('sap', orbiter, growth.thorn)])),
  };
}
