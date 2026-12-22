// The Rootmother, built whole on her own rig: a second trunk of wound roots with a mother's face in its bark and boughs
// for arms, moss hanging down her back, risen from a hollow stump whose doors of bark shut on a burning heart.
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BodyForm } from '../../../form/bodyForm';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import { bodyForm, heartwood, mossForm, ropesOf } from './body';
import * as growth from './growth';
import { eye } from './head';
import { BRANCH_LENGTH, rootmotherRig, ROOTS, type RootmotherRig } from './rig';
import { rootForm, rootNet } from './roots';
import * as stump from './stump';

const SIDES = [1, -1] as const;
const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, cell: number, triangles: number,
  error: number): FormNet => (
  { on, box: boxOf(low, high, side), net: { cell, triangles, error } }
);

/** Her body's nets: her trunk, her arms and hands, her head; and her moss's. */
function bodyNets(rig: RootmotherRig, laid: () => BodyForm, bones: Node[]): Pieces {
  const { waist, chest, neck, head, hair, shoulder, elbow, hand } = rig;
  const limbs = Object.fromEntries(SIDES.flatMap((side, i): [string, FormNet][] => [
    [`arm${i}`, net([shoulder[i], elbow[i]], [0.3, 2.68, -0.36], [0.95, 4.98, 0.34], side, 0.0205, 2700, 0.0045)],
    [`hand${i}`, net([hand[i]], [0.12, 1.82, -0.62], [1.08, 2.92, 0.26], side, 0.0145, 2600, 0.003)],
  ]));
  return {
    ...netPieces('hide', bones, laid, {
      ...limbs,
      trunk: net([waist, chest, neck, head], [-0.95, 2.4, -0.9], [0.95, 4.93, 0.9], 1, 0.025, 10000, 0.005),
    }),
    ...netPieces('face', bones, laid, {
      head: net([chest, neck, head], [-0.42, 4.9, -0.38], [0.42, 5.98, 0.42], 1, 0.0098, 10000, 0.0018),
    }),
    ...netPieces('moss', [head, hair, chest], () => mossForm(rig, [head, hair, chest]), {
      hair: net([head, hair, chest], [-0.98, 2.85, -0.9], [0.98, 6.0, 0.46], 1, 0.022, 7500, 0.008),
    }),
  };
}

/** Her pieces on `rig`. */
export function sculpt(rig: RootmotherRig = rootmotherRig()): Pieces {
  const { root, tree, heart, doors, waist, chest, neck, head, hair, shoulder, elbow, hand, held, thrown, crawlers } =
    rig;
  const bones = [waist, chest, neck, head, ...shoulder, ...elbow, ...hand];
  let whole: BodyForm | null = null;
  const laid = (): BodyForm => whole ??= bodyForm(rig, bones);
  const [waistAt, chestAt, hairAt] = atRest(root, waist, chest, hair);
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  const pieces: Pieces = {
    ...bodyNets(rig, laid, bones),
    eyes: { in: 'eye', on: head, twin: head, make: eye },
    woodLow: on('root', waist, () => heartwood(2.65, 3.8, waistAt.y)),
    woodHigh: on('root', chest, () => heartwood(3.7, 4.62, chestAt.y)),
    onTrunk: on('leaf', chest, () => growth.onTrunk(laid().fieldOn([waist, chest, neck]), chestAt.y)),
    inHair: on('leaf', hair, () => growth.inHair(ropesOf(), hairAt)),
    crown: on('hide', head, growth.crownWood),
    crownLeaves: on('leaf', head, growth.crownLeaves),
    buds: on('bud', head, growth.buds),
    wall: on('bark', tree, stump.wall),
    hollowFloor: on('moss', tree, stump.hollowFloor),
    hollow: on('crack', tree, stump.hollow),
    heart: on('heart', heart, stump.heart),
    ...netPieces('moss', [tree], () => growth.rimMoss(rig), {
      rimMoss: net([tree], [-2.2, 2.5, -2.2], [2.2, 3.6, 2.2], 1, 0.036, 4200, 0.008),
    }),
    ivy: on('leaf', tree, growth.ivy),
    ferns: on('leaf', tree, growth.ferns),
    shelves: on('leaf', tree, growth.shelves),
  };
  SIDES.forEach((side, i) => {
    pieces[`door${i}`] = on('bark', doors[i], () => stump.door(side));
    pieces[`doorIvy${i}`] = on('leaf', doors[i], () => growth.doorIvy(side));
  });
  ROOTS.forEach((_, i) => {
    Object.assign(pieces, netPieces('root', [tree, crawlers[i].j], () => rootForm(rig, i), { [`root${i}`]: rootNet(rig, i) }));
  });
  // the branch grown out of her hand, and those she has thrown
  [held, ...thrown].forEach((joint, i) => {
    pieces[`branch${i}`] = on('root', joint, () => growth.branch(BRANCH_LENGTH));
  });
  return pieces;
}
