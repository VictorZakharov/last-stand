// The Stag of Ash's joints: its trunk, four legs of three bones and a hoof each, its neck and head, its antlers on a
// joint of their own (shed at half its life) and the stakes they break into.
import { Node, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { STAG } from '../../../../../data/foes/stag';
import { joint } from '../../../rig';

/** its back's height over the floor at rest (m: its body's joint) */
export const BODY_Y = 3.42;

/** A leg's three bones (m, top down) and how each is set at rest (rad about x: + back). */
export interface LegBones { bones: Vec3Tuple; rest: Vec3Tuple }

/** A deer's: the fore's elbow back against the chest's foot, its knee low and the cannon under it; the hind's stifle
 *  forward in the flank, its hock back and high. Each pair's two upper bones stand at 0.88 of their reach from hip to
 *  cannon, room for a stance's ends (the fore's at 0.98, a planted hoof slid 4 cm in a charge and three stepped at once
 *  in its walk: `lab boss --parts stagStride`). */
export const FORE: LegBones = { bones: [1.02, 1.29, 0.86], rest: [0.61, -0.96, 0.35] };
export const HIND: LegBones = { bones: [1.04, 1.32, 1.15], rest: [-0.54, 1.04, -0.5] };

/** Where its legs hang from its body (m: across, up, along), and each one's landing in its walk's stride. */
export const LEGS: { at: Vec3Tuple; hind: boolean; side: 1 | -1; walk: number }[] = [
  { at: [0.45, -0.3, 1.66], hind: false, side: 1, walk: 0.25 },
  { at: [-0.45, -0.3, 1.66], hind: false, side: -1, walk: 0.75 },
  { at: [0.44, 0, -1.42], hind: true, side: 1, walk: 0 },
  { at: [-0.44, 0, -1.42], hind: true, side: -1, walk: 0.5 },
];

/** its neck's foot on its body, and its head's joint at its neck's top (m) */
export const NECK: Vec3Tuple = [0, 0.6, 1.8];
export const NECK_TOP: Vec3Tuple = [0, 1.35, 0.85];

/** how far under its hoof's joint the sole meets the floor, and how far ahead of it (m) */
export const HOOF_SOLE = 0.21;
export const SOLE_AHEAD = 0.05;

/** how many stakes its shed antlers break into */
export const STAKES = STAG.shed.stakes;
/** a stake's length from its butt (in the floor) to its top (m) */
export const STAKE_LENGTH = 2.6;

export interface StagRig {
  root: Node;
  body: Node;
  neck: Node;
  head: Node;
  antlers: Node;
  /** each leg's joints, top down (`LEGS`' order), and its hoof's */
  legs: Node[][];
  hooves: Node[];
  stakes: Node[];
  stand: () => { on: Node; geometry: Geometry }[];
}

/** Its joints on a root of their own, at rest: the skin is bound to them so. */
export function stagRig(): StagRig {
  const root = new Node();
  const body = joint(root, 0, BODY_Y, 0);
  body.name = 'stag-trunk';
  const hooves: Node[] = [];
  const legs = LEGS.map(({ at, hind }) => {
    const { bones, rest } = hind ? HIND : FORE;
    const chain = [joint(body, ...at)];
    // (swung out about its body's long axis first, then about its own across: `stepLegs` turns it out for a turn)
    chain[0].rotation.order = 'ZXY';
    for (let k = 1; k < 3; k++) chain.push(joint(chain[k - 1], 0, -bones[k - 1], 0));
    chain.forEach((bone, k) => { bone.rotation.x = rest[k]; });
    hooves.push(joint(chain[2], 0, -bones[2], 0));
    return chain;
  });
  const neck = joint(body, ...NECK);
  const head = joint(neck, ...NECK_TOP);
  const antlers = joint(head, 0, 0, 0);
  const stakes = Array.from({ length: STAKES }, () => joint(root, 0, 0, 0));
  const stand = (): { on: Node; geometry: Geometry }[] => standIns(body, neck, head, legs);
  return { root, body, neck, head, antlers, legs, hooves, stakes, stand };
}

/** Its bulk in plain shapes, for a shot to meet where nothing is drawn. */
function standIns(body: Node, neck: Node, head: Node, legs: Node[][]): { on: Node; geometry: Geometry }[] {
  const ball = (x: number, y: number, z: number): Geometry => shapes.sphere(1, 14, 10).scale(x, y, z);
  const limbs = legs.flatMap((chain, i) => chain.map((on, k) => {
    const long = (LEGS[i].hind ? HIND : FORE).bones[k];
    const r = [0.3, 0.18, 0.13][k];
    return { on, geometry: shapes.cylinder(r, r * 0.75, long, 8).translate(0, -long / 2, 0) };
  }));
  const top = new Vec3(...NECK_TOP);
  const lean = Math.atan2(top.z, top.y);
  return [
    { on: body, geometry: ball(0.76, 0.86, 1.9).translate(0, 0.1, 0) },
    { on: body, geometry: ball(0.74, 0.98, 0.9).translate(0, 0, 1.2) },
    { on: body, geometry: ball(0.76, 0.86, 0.85).translate(0, 0.2, -1.4) },
    { on: neck, geometry: shapes.cylinder(0.34, 0.58, top.length() + 0.4, 10).translate(0, top.length() / 2 - 0.1, 0).rotateX(lean) },
    { on: head, geometry: ball(0.33, 0.36, 0.5).translate(0, 0.06, 0.15) },
    { on: head, geometry: ball(0.2, 0.22, 0.52).translate(0, -0.12, 0.82) },
    ...limbs,
  ];
}
