// An arm solved to where what it holds goes, as a body would reach there: of all the arms that get it there, the one
// furthest from the joints' stops, in front of the body rather than twisted behind it, and clear of the body.
import { Euler, Mat4, Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import {
  bodyShape, elevationLimit, overlaps, ROM, rotationRange, wristTurn,
} from '../../src/entities/models/anatomy.ts';
import type { Joints } from '../../src/entities/models/rig.ts';
import type { Point } from './motion.ts';
import { armOnly } from './touch.ts';

/** An arm by a body's angles (degrees): the upper arm's height from hanging, the plane it's raised in (0 out to the
 *  side, 90 forward, -90 back), its turn about itself, the elbow's bend, the forearm's turn over, the wrist's bend to
 *  the palm and to the thumb. */
export type ArmAngles = number[];

const RAD = Math.PI / 180;
const DOWN = new Vec3(0, -1, 0);
const ALONG = new Vec3(0, 1, 0);
/** the angles a solve looks through */
const LEAST = [0, -80, -70, 0, -80, -60, -25];
const MOST = [170, 125, 90, 145, 80, 30, 18];
/** arms a solve starts from: hanging, forward, out to the side, over the shoulder, across the chest */
const STARTS: ArmAngles[] = [
  [15, 40, 0, 20, 0, 0, 0], [60, 80, 0, 40, 0, 0, 0], [60, 10, 0, 30, 0, 0, 0], [45, 30, 40, 80, 0, 0, 0],
  [150, 60, 60, 110, 0, 0, 0], [60, 115, 0, 90, 0, 0, 0], [35, -40, 0, 30, 0, 0, 0],
];
const FIRST_STEP = 24;
const LAST_STEP = 0.4;
/** what a centimetre off costs, and a degree the piece is turned off its way and off its face */
const COSTS = {
  off: 1, offRest: 4, way: 0.35, face: 0.2, loose: 0.01, stops: 14, twist: 9, turnedOut: 12, raised: 12, behind: 0.6,
  through: 2.5, under: 2, change: 0.01, goesOn: 0.05, lifted: 0.5,
};
/** an arm is comfortable this share of the way to each joint's stop */
const EASY = 0.7;
/** how much more an arm he has already reached a place with may cost than another there */
const AS_BEFORE = 3;
/** an elbow kept down has its upper arm raised no further than this (degrees from hanging) */
const LOW = 65;
/** how far a haft slants through a closed fist, from its heel to its first finger (degrees) */
export const SLANTS = 25;
/** an arm raised this far behind his side is twisted behind his back (degrees), once it's raised so high */
const TWISTED = { plane: -30, height: 40 };

/** The turns of an arm's joints at `angles`; `vis`, the drawn hand's own turn on its joint. */
export function setArm(j: Joints, left: boolean, angles: ArmAngles, vis: Quat): void {
  const [height, plane, turn, bend, over, flexion, radial] = angles;
  const side = left ? 1 : -1;
  const level = Math.sin(height * RAD);
  const way = new Vec3(
    side * level * Math.cos(plane * RAD), -Math.cos(height * RAD), level * Math.sin(plane * RAD),
  );
  const [shoulder, elbow, hand] = armJoints(j, left);
  shoulder.quaternion.setFromUnitVectors(DOWN, way)
    .multiply(new Quat().setFromAxisAngle(ALONG, side * turn * RAD));
  elbow.quaternion.setFromEuler(new Euler(-bend * RAD, 0, 0));
  wristTurn(over, flexion, radial, left, hand.quaternion).multiply(vis.clone().invert());
}

/** The joint chain for the selected arm. */
export const armJoints = (j: Joints, left: boolean): Node[] => (
  left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR]
);

/** What an arm is solved for: the piece as it sits in the drawn hand, and where it goes (world). */
export interface Reach {
  inHand: Mat4;
  drawn: Node;
  grip: Vec3;
  /** none: any way will do about its face (a round shield) */
  points?: Vec3;
  faces?: Vec3;
  /** its back will do as well as its front (a blade laid on either flat) */
  either?: boolean;
  /** the piece swings in his hand to its way: how his fist points it matters little */
  loose?: boolean;
  /** a moment of a hold already begun: the arm goes on from the one before, never to another way of reaching it */
  goesOn?: boolean;
  /** a haft in his fist: it may slant through it (`SLANTS`) */
  slants?: boolean;
  /** his elbow is kept down, his forearm going up to it */
  low?: boolean;
  /** his empty hand rests there: it touches, or it hovers over his knee (a comfier arm was worth 7 cm of air) */
  rests?: boolean;
  /** points over the piece (its own frame), and how deep they are in what they must keep out of (world, m) */
  outline: Vec3[];
  depthOf: (points: Vec3[]) => number;
}

/** Result of solving a reach. */
export interface Solved {
  angles: ArmAngles;
  /** how far the piece is from its place (m) and off its way (degrees) */
  off: number;
  turned: number;
  /** what's wrong with the arm as a body's, in words */
  faults: string[];
}

/** The arm that takes a piece where `reach` says, from the body as it is now; `before`, the arm it comes from;
 *  `known`, arms that got to this place before. */
export function solveArm(j: Joints, left: boolean, reach: Reach, hands: { L?: Node; R?: Node },
  before?: ArmAngles, known: ArmAngles[] = []): Solved {
  const vis = reach.drawn.quaternion.clone();
  const shape = armOnly(bodyShape(j, hands), left);
  const read = (angles: ArmAngles) => {
    setArm(j, left, angles, vis);
    armJoints(j, left)[0].updateMatrixWorld(true);
    return misses(reach);
  };
  const cost = (angles: ArmAngles): number => {
    const { off, turned, askew, under } = read(angles);
    const through = overlaps(shape).reduce((sum, { depth }) => sum + depth * 100, 0);
    const change = before ? angles.reduce((sum, angle, k) => sum + Math.abs(angle - before[k]), 0) : 0;
    const way = reach.loose ? COSTS.loose : COSTS.way;
    return (reach.rests ? COSTS.offRest : COSTS.off) * off * 100
      + way * Math.max(0, turned - (reach.slants ? SLANTS : 0))
      + COSTS.face * askew + discomfort(angles)
      + (reach.low ? COSTS.lifted * Math.max(0, angles[0] - LOW) : 0)
      + COSTS.through * through + COSTS.under * under * 100 + (reach.goesOn ? COSTS.goesOn : COSTS.change) * change;
  };
  const others = reach.goesOn ? [] : STARTS;
  const starts = before ? [before, ...others] : STARTS;
  // (every start searched coarsely, the best two to the end)
  const coarse = starts.map((start) => descend(cost, start, FIRST_STEP, 5)).sort((a, b) => a.cost - b.cost);
  const [found] = coarse.slice(0, 2).map(({ angles }) => descend(cost, angles, 6, LAST_STEP))
    .sort((a, b) => a.cost - b.cost);
  // (back at a place, he reaches there as he did before unless that costs him clearly more now)
  const again = known.map((angles) => descend(cost, angles, 2, LAST_STEP)).sort((a, b) => a.cost - b.cost)[0];
  const best = again && again.cost < found.cost + AS_BEFORE ? again : found;
  const { off, turned } = read(best.angles);
  const faults = faultsOf(best.angles);
  for (const { limb, solid, depth } of overlaps(shape, 0.01)) {
    faults.push(`${limb} ${(depth * 100).toFixed(0)} cm into ${solid}`);
  }
  return { angles: best.angles.map((angle) => Math.round(angle)), off, turned, faults };
}

/** How far the piece in his hand is from its place, how deep in what it must keep out of (m), and how far off its way
 *  and its face (degrees). */
function misses({ inHand, drawn, grip, points, faces, either, outline, depthOf }: Reach):
  { off: number; turned: number; askew: number; under: number } {
  const at = new Mat4().multiplyMatrices(drawn.matrixWorld, inHand);
  const place = new Vec3();
  const turn = new Quat();
  at.decompose(place, turn, new Vec3());
  const turned = points ? new Vec3(0, 1, 0).applyQuaternion(turn).angleTo(points) / RAD : 0;
  const askew = faces ? new Vec3(0, 0, 1).applyQuaternion(turn).angleTo(faces) / RAD : 0;
  return {
    off: place.distanceTo(grip),
    turned,
    askew: either ? Math.min(askew, 180 - askew) : askew,
    under: depthOf(outline.map((corner) => corner.clone().applyMatrix4(at))),
  };
}

/** How twisted a hand is on its arm, by the forearm's turn and the wrist's two bends together (0 straight, 1 one of
 *  them at its stop): each well inside its own stop, three at once are a twist nobody holds. */
export function handTwist(turns: number[]): number {
  return Math.hypot(...turns.map((angle, k) => angle / (angle < 0 ? -LEAST[k + 4] : MOST[k + 4])));
}

/** What an arm costs for being near its stops or behind him. */
function discomfort(angles: ArmAngles): number {
  const [height, plane] = angles;
  let cost = 0;
  angles.forEach((angle, k) => {
    // (hanging straight and an elbow straight are easy; the rest are easiest midway)
    if (k === 1) return;
    const share = k === 0 || k === 3 ? angle / MOST[k] : angle / (angle < 0 ? -LEAST[k] : MOST[k]);
    const past = Math.max(0, Math.abs(share) - EASY) / (1 - EASY);
    cost += COSTS.stops * past * past;
  });
  // (an elbow held up from his side when it needn't be)
  cost += COSTS.raised * (height / MOST[0]) ** 2;
  // (his forearm swung out to the side from a still elbow)
  cost += COSTS.turnedOut * (Math.max(0, angles[2]) / MOST[2]) ** 2;
  cost += COSTS.twist * handTwist(angles.slice(4)) ** 2;
  const behind = Math.max(0, -plane - 15) * Math.sin(height * RAD);
  return cost + COSTS.behind * behind + Math.max(0, height - elevationLimit(plane));
}

/** What a body couldn't do of `angles`, or would only do in pain, in words. */
export function faultsOf(angles: ArmAngles): string[] {
  const [height, plane, turn, bend, over, flexion, radial] = angles;
  const faults: string[] = [];
  if (height > TWISTED.height && plane < TWISTED.plane) faults.push('twisted behind his back');
  if (height > elevationLimit(plane) + 1) faults.push('raised past the shoulder\'s stop');
  const [turnLeast, turnMost] = rotationRange(height);
  const joints: [string, number, readonly number[]][] = [
    ['upper arm\'s turn', turn, [turnLeast, turnMost]], ['elbow', bend, ROM['elbow.flexion']],
    ['forearm\'s turn', over, ROM['forearm.pronation']], ['wrist\'s bend', flexion, ROM['wrist.flexion']],
    ['wrist\'s side bend', radial, ROM['wrist.radial']],
  ];
  for (const [name, angle, [least, most]] of joints) {
    if (angle < least || angle > most) faults.push(`${name} past its stop (${Math.round(angle)})`);
  }
  return faults;
}

/** `start` moved an angle at a time while that costs less, by steps from `step` halved down to `last` (degrees). */
function descend(cost: (angles: ArmAngles) => number, start: ArmAngles, step: number, last: number):
  { angles: ArmAngles; cost: number } {
  const angles = [...start];
  let least = cost(angles);
  for (let by = step; by >= last; by /= 2) {
    for (let better = true, rounds = 0; better && rounds < 12; rounds++) {
      better = false;
      for (let k = 0; k < angles.length; k++) {
        for (const way of [by, -by]) {
          const was = angles[k];
          angles[k] = Math.min(MOST[k], Math.max(LEAST[k], was + way));
          const now = cost(angles);
          if (now < least - 1e-4) {
            least = now;
            better = true;
            break;
          }
          angles[k] = was;
        }
      }
    }
  }
  return { angles, cost: least };
}

/** Convert a stored coordinate triple to a scene vector. */
export const vectorOf = (point: Point): Vec3 => new Vec3(...point);
