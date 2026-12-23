// The Rootmother's joints: a rig of her own, a second trunk with arms out of a hollow stump. Her fight, her cage and
// her burrow are written against these joints and measures, so they stay where they are whatever is laid on them.
// Apart from her pieces, which the fight's server never loads (headless/swap/entities/models/form/lay.ts): it lays
// `stand`.
import { Node, Quat, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import type { SculptRig } from '../../../form/lay';
import { joint } from '../../../rig';

/** the trunk's outside, bottom to top ([radius, height], m): a flared foot, a waist, the rim of its hollow */
export const TRUNK: [number, number][] = [
  [2.5, 0], [2.24, 0.3], [2.0, 0.9], [1.88, 1.7], [1.82, 2.4], [1.8, 3.0], [1.8, 3.2],
];
/** her waist's joint, in the hollow (m up), and the hollow's floor of moss round her */
export const WAIST_Y = 2.85;
export const FLOOR_Y = 2.76;
/** her heart: how high in the trunk's front, and how far out from its middle (m) */
export const HEART_Y = 1.75;
export const HEART_Z = 1.86;
/** the gap either side of her front the roots leave for her heart, and where its doors hang (rad) */
export const HEART_GAP = 0.55;
export const HINGE = 0.36;
/** her arms' bones (m) */
export const UPPER = 0.95;
export const FORE = 0.86;
/** a thrown branch's length (m), along its joint's +y from its butt to its tip */
export const BRANCH_LENGTH = 2;
/** a branch's scale while it's not shown: tiny, never 0 (a zero scale's inverse is NaN, black lines on screen) */
export const NO_SIZE = 1e-4;
/** how many thrown branches her model keeps (a line's five and one more: the oldest is taken past that) */
const THROWN_POOL = 6;

/** The trunk's outside radius `y` m up. */
export function trunkAt(y: number): number {
  for (let i = 1; i < TRUNK.length; i++) {
    if (TRUNK[i][1] < y) continue;
    const [[r0, y0], [r1, y1]] = [TRUNK[i - 1], TRUNK[i]];
    return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  }
  return TRUNK[TRUNK.length - 1][0];
}

/** A point at angle `turn` round the trunk (from her front, to her left), `out` m from its middle and `y` up. */
export const round = (turn: number, out: number, y: number): Vec3 =>
  new Vec3(Math.sin(turn) * out, y, Math.cos(turn) * out);

/** One floor root: its joint at its knee (its +z laid along the root to its foot, `turned`), the knee and the foot
 *  where
 *  it meets the floor in the tree's frame at rest, that foot in its joint's, and its length between them. */
export interface Crawler {
  j: Node;
  turned: Quat;
  knee: Vec3;
  foot: Vec3;
  footIn: Vec3;
  length: number;
}

/** A root: its turn round the trunk (rad), how far out its foot is (m), how thick it is at its knee, how far it bends
 *  aside on its way, and whether it comes over the rim from her or out of the wall. */
export interface Root { turn: number; out: number; thick: number; bend: number; over: boolean }

/** Her eight roots, from her front's left round her back to its right: none before her heart. */
export const ROOTS: Root[] = [
  { turn: 0.64, out: 2.7, thick: 0.265, bend: 0.12, over: true },
  { turn: 1.24, out: 2.95, thick: 0.27, bend: -0.1, over: true },
  { turn: 1.98, out: 2.75, thick: 0.24, bend: 0.14, over: true },
  { turn: 2.74, out: 2.9, thick: 0.25, bend: -0.08, over: true },
  { turn: 3.5, out: 2.85, thick: 0.23, bend: 0.12, over: true },
  { turn: 4.28, out: 2.75, thick: 0.255, bend: -0.12, over: true },
  { turn: 5.02, out: 2.95, thick: 0.265, bend: 0.1, over: true },
  { turn: -0.64, out: 2.7, thick: 0.27, bend: -0.1, over: true },
];
const KNEE_Y = 0.72;

function crawler(tree: Node, { turn, out, bend }: Root): Crawler {
  const knee = round(turn, trunkAt(KNEE_Y) + 0.16, KNEE_Y);
  const foot = round(turn + bend, out, 0.04);
  const turned = new Quat().setFromUnitVectors(new Vec3(0, 0, 1), foot.clone().sub(knee).normalize());
  const j = joint(tree, knee.x, knee.y, knee.z);
  j.quaternion.copy(turned);
  // (its turn as built, for the lab's reading of where its foot rests)
  j.userData.turned = turned.clone();
  const footIn = foot.clone().sub(knee).applyQuaternion(turned.clone().invert());
  return { j, turned, knee, foot, footIn, length: foot.distanceTo(knee) };
}

export interface RootmotherRig extends SculptRig {
  root: Node;
  /** her stump, her heart in it and its two doors on their hinges (her left's first) */
  tree: Node;
  heart: Node;
  doors: Node[];
  waist: Node;
  chest: Node;
  neck: Node;
  head: Node;
  hair: Node;
  /** her arms, the one on her left (+x) first, whose hand grows the branch she throws */
  shoulder: Node[];
  elbow: Node[];
  hand: Node[];
  held: Node;
  thrown: Node[];
  crawlers: Crawler[];
}

export function rootmotherRig(): RootmotherRig {
  const root = new Node();
  const tree = joint(root);
  const heart = joint(tree, 0, HEART_Y, HEART_Z - 0.1);
  const around = trunkAt(HEART_Y);
  const doors = [1, -1].map((side) => {
    const hinge = joint(tree, Math.sin(side * HINGE) * around, HEART_Y, Math.cos(side * HINGE) * around + 0.02);
    hinge.rotation.y = side * HINGE;
    return hinge;
  });
  const crawlers = ROOTS.map((spec) => crawler(tree, spec));
  const waist = joint(tree, 0, WAIST_Y, 0);
  const chest = joint(waist, 0, 0.95, 0);
  const neck = joint(chest, 0, 1.12, 0.04);
  const head = joint(neck, 0, 0.42, 0.02);
  const hair = joint(head, 0, 0.45, -0.05);
  const shoulder = [1, -1].map((side) => joint(chest, side * 0.6, 0.8, 0));
  const elbow = shoulder.map((from) => joint(from, 0, -UPPER, 0));
  const hand = elbow.map((from) => joint(from, 0, -FORE, 0));
  // (across her palm, in the crook of her fingers)
  const held = joint(hand[0], -0.5, -0.5, -0.2);
  held.rotation.z = -1.85;
  const thrown = Array.from({ length: THROWN_POOL }, () => joint(root));
  for (const branch of [held, ...thrown]) branch.scale.setScalar(NO_SIZE);
  const rig = { root, tree, heart, doors, waist, chest, neck, head, hair, shoulder, elbow, hand, held, thrown,
    crawlers };
  return { ...rig, stand: () => standing(rig) };
}

/** What a shot meets of her where nothing is drawn: her stump, her trunk, her head, her arms and her eight roots. */
function standing(rig: Omit<RootmotherRig, 'stand'>): { on: Node; geometry: Geometry }[] {
  const moved = (geometry: Geometry, at: Vec3Tuple): Geometry => geometry.translate(...at);
  const limb = (r: number, long: number): Geometry => moved(shapes.cylinder(r, r * 0.75, long, 8), [0, -long / 2, 0]);
  return [
    { on: rig.tree, geometry: moved(shapes.cylinder(1.8, 2.4, 3.2, 20), [0, 1.6, 0]) },
    { on: rig.waist, geometry: moved(shapes.cylinder(0.42, 0.5, 1.1, 12), [0, 0.45, 0]) },
    { on: rig.chest, geometry: moved(shapes.box(1.1, 1, 0.66), [0, 0.42, 0]) },
    { on: rig.neck, geometry: moved(shapes.cylinder(0.15, 0.17, 0.4, 8), [0, 0.1, 0]) },
    { on: rig.head, geometry: moved(shapes.sphere(1, 12, 8).scale(0.38, 0.5, 0.42), [0, 0.3, -0.02]) },
    ...rig.shoulder.map((on) => ({ on, geometry: limb(0.17, UPPER) })),
    ...rig.elbow.map((on) => ({ on, geometry: limb(0.13, FORE) })),
    ...rig.crawlers.map(({ j: on, length }, i) => ({
      on, geometry: moved(shapes.cylinder(ROOTS[i].thick * 0.35, ROOTS[i].thick, length, 7).rotateX(Math.PI / 2),
        [0, 0, length / 2]),
    })),
  ];
}
