// The Rootmother, built whole on her own rig: roots wound into a mother's body with a face carved of pale wood, arms of
// roots, moss for hair and a crown of boughs in bud, risen from a hollow stump whose doors of bark stand before a
// burning heart.
import type { Geometry, Node } from '../../../../../engine/api/index.ts';
import { BodyForm } from '../../../form/bodyForm';
import { atRest, boxOf, netPieces, type Pieces } from '../../../form/pieces';
import * as arms from './arms';
import * as growth from './growth';
import * as hair from './hair';
import { hand, tendons } from './hands';
import { eye, furrowAt, grainMap, headOf, lines, sap, wrinkled } from './head';
import { BRANCH_LENGTH, rootmotherRig, ROOTS, type RootmotherRig } from './rig';
import { rootJoints, rootWood } from './roots';
import * as stump from './stump';
import { WOOD } from './tones';
import { heartwood, trunkJoints, trunkSap, trunkWood } from './torso';

const SIDES = [1, -1] as const;

/** Her head: a net of its own, carried by her neck's roots. */
function headForm({ root, head }: RootmotherRig): BodyForm {
  const form = new BodyForm(root, [head]);
  const [at] = atRest(root, head);
  form.size = 2.6;
  form.trueSize = true;
  form.darkest = 0.4;
  form.pair(head, head, headOf, WOOD);
  form.lumps = (x, y, z) => wrinkled(x - at.x, y - at.y, z - at.z);
  form.mottle = (x, y, z, out) => {
    const dark = 1 - 0.34 * furrowAt(x - at.x, y - at.y, z - at.z);
    out.set(dark, dark * (0.94 + 0.06 * dark), dark * (0.9 + 0.1 * dark));
  };
  return form;
}

/** Her pieces on `rig`. */
export function sculpt(rig: RootmotherRig = rootmotherRig()): Pieces {
  const { root, tree, heart, doors, chest, head, hair: hanging, held, thrown } = rig;
  const [chestAt, hairAt, headAt] = atRest(root, chest, hanging, head);
  const on = (material: string, node: Node | Node[], make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  const pieces: Pieces = {
    trunk: on('wood', trunkJoints(rig), trunkWood),
    heartwood: on('dark', trunkJoints(rig), heartwood),
    trunkSap: on('eye', trunkJoints(rig), trunkSap),
    ...netPieces('face', [head], () => headForm(rig), {
      head: { on: [head], box: boxOf([-0.5, 5.05, -0.52], [0.5, 6.2, 0.7]), net: { cell: 0.0125, triangles: 9600, error: 0.0024 },
        mapped: (x, y, z) => grainMap(x - headAt.x, y - headAt.y, z - headAt.z) },
    }),
    eyes: { in: 'eye', on: head, twin: head, make: eye },
    lines: { in: 'dark', on: head, twin: head, make: lines },
    faceSap: { in: 'eye', on: head, twin: head, make: sap },
    onHead: on('hair', head, hair.onHead),
    cap: on('moss', head, hair.cap),
    capTufts: on('leaf', head, hair.capTufts),
    hair: on('hair', hanging, () => hair.hanging(hairAt)),
    hairNeedles: on('leaf', hanging, () => hair.needles(hairAt)),
    sprays: on('leaf', hanging, () => hair.sprays(hairAt)),
    shoulderMoss: on('moss', chest, () => growth.shoulderMoss(chestAt.y)),
    onShoulders: on('leaf', chest, () => growth.onShoulders(chestAt.y)),
    crown: on('wood', head, growth.crownWood),
    crownLeaves: on('leaf', head, growth.crownLeaves),
    buds: on('bud', head, growth.buds),
    wall: on('bark', tree, stump.wall),
    hollowFloor: on('moss', tree, stump.hollowFloor),
    hollowRoots: on('wood', tree, growth.hollowRoots),
    hollow: on('wood', tree, stump.hollow),
    hollowLight: on('crack', tree, stump.hollowLight),
    heart: on('heart', heart, stump.heart),
    ...netPieces('moss', [tree], () => growth.rimMoss(rig), {
      rimMoss: { on: [tree], box: boxOf([-2.2, 2.5, -2.2], [2.2, 3.7, 2.2]), net: { cell: 0.036, triangles: 3200, error: 0.011 } },
    }),
    ivy: on('leaf', tree, growth.ivy),
    ferns: on('leaf', tree, growth.ferns),
    shelves: on('leaf', tree, growth.shelves),
  };
  SIDES.forEach((side, i) => {
    pieces[`arm${i}`] = on('wood', arms.armJoints(rig, i), () => arms.arm(side));
    pieces[`hand${i}`] = on('wood', arms.armJoints(rig, i), () => hand(side));
    pieces[`tendons${i}`] = on('wood', arms.armJoints(rig, i), () => tendons(side));
    pieces[`armSap${i}`] = on('eye', arms.armJoints(rig, i), () => arms.armSap(side));
    pieces[`door${i}`] = on('bark', doors[i], () => stump.door(side));
    pieces[`doorIvy${i}`] = on('leaf', doors[i], () => growth.doorIvy(side));
  });
  ROOTS.forEach((_, i) => {
    pieces[`root${i}`] = on('wood', rootJoints(rig, i), () => rootWood(rig, i));
  });
  // the branch grown out of her hand, and those she has thrown
  [held, ...thrown].forEach((joint, i) => {
    pieces[`branch${i}`] = on('root', joint, () => growth.branch(BRANCH_LENGTH));
  });
  return pieces;
}
