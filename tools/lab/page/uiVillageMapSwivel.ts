// tools/lab ui `villageMapElbows`'s swivel map: where round its circle an elbow can be while his hand holds the
// sheet. His wrist's place and his hand's turn are given by the hold, his shoulder by his body, so the one thing
// left free in an arm is its elbow's place on the circle round the line from shoulder to wrist (its swivel). The
// map pins the elbow at each of `STEPS` places round that circle in turn (the arm's own solve, its pole pointed
// there and worth more than any range) and reads how far the forearm's turn and the wrist's two bends are past
// their ranges there (`ROM` in models/anatomy.ts), and how far the wrist is bent. Read frame by frame it shows
// what no weight in the solve can: whether the places within the ranges stay one run from the packet's coming up
// to the sheet's lying flat (then an elbow can follow it with no jump), or part into two (then the hold's own
// hand turn asks for a jump, and the turn is what to change).
// The angle is as his eyes see it: 0 with the elbow straight under the line, 90 out to the arm's own side, -90 in
// towards the sheet's middle.
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import { breaches, measureBody } from '../../../src/entities/models/anatomy';
import { recall, remembered, solveArm } from '../../../src/entities/models/armIK';
import type { Model } from '../../../src/types';
import type { Side } from './uiVillageMapTurns';

/** the places round the circle an elbow is pinned at, and the degrees between two */
const STEPS = 24;
const STEP_DEG = 360 / STEPS;
/** what the pole is worth while it pins the elbow (degrees of the ranges' excess): more than any range's */
const PINNED = 1e5;
/** an excess under this (degrees) counts as within the ranges: the rig's own rounding */
const WITHIN = 3;
const DEG = 180 / Math.PI;

/** An elbow's place on its circle: its angle (degrees), how far the arm's ranges are passed there (degrees, the
 *  forearm's and the wrist's summed), which is passed furthest (`p` the forearm's turn, `f` the wrist's bend back
 *  or forth, `r` its bend to a side; a dot none) and the wrist's bend back or forth (degrees). */
export interface SwivelPlace {
  angle: number;
  excess: number;
  worst: string;
  bent: number;
}

/** An arm's swivel on one frame: each place round its circle, the place the game has its elbow at, and the angle
 *  the hold would rather have it at (its pole's, where the game says it). */
export interface Swivel {
  places: SwivelPlace[];
  now: SwivelPlace;
  rather?: number;
}

/** An arm's three joints. */
interface Arm {
  shoulder: Node;
  elbow: Node;
  hand: Node;
}

function armOf(model: Model, side: Side): Arm {
  const joints = model.joints!;
  if (side === 'left') return { shoulder: joints.shoulderL, elbow: joints.elbowL, hand: joints.handL };
  return { shoulder: joints.shoulderR, elbow: joints.elbowR, hand: joints.handR };
}

/** The circle's frame, in the world: the line from shoulder to wrist, the way straight down from it as his eyes
 *  see it, and the way out to the arm's own side. */
interface Circle {
  from: Vec3;
  under: Vec3;
  out: Vec3;
}

function circleOf(arm: Arm, side: Side, eyes: Node): Circle {
  const from = arm.shoulder.getWorldPosition(new Vec3());
  const along = arm.hand.getWorldPosition(new Vec3()).sub(from).normalize();
  const down = new Vec3(0, -1, 0).transformDirection(eyes.matrixWorld);
  const under = down.addScaledVector(along, -down.dot(along)).normalize();
  const own = new Vec3(side === 'left' ? -1 : 1, 0, 0).transformDirection(eyes.matrixWorld);
  const out = new Vec3().crossVectors(along, under);
  if (out.dot(own) < 0) out.negate();
  return { from, under, out };
}

/** How far the arm's ranges are passed as it stands, and its wrist's bend. */
function readArm(model: Model, side: Side, angle: number): SwivelPlace {
  model.root.updateMatrixWorld(true);
  const hands = model.hands!;
  const letter = side === 'left' ? 'L' : 'R';
  const body = measureBody(model.joints!, { L: hands.L.vis, R: hands.R.vis });
  const mine = breaches(body, WITHIN).filter((breach) => (
    breach.name.startsWith(`forearm${letter}.`) || breach.name.startsWith(`wrist${letter}.`)
  ));
  const excess = mine.reduce((sum, breach) => sum + breach.by, 0);
  const worst = mine.length ? mine[0].name.split('.')[1][0] : '.';
  return { angle, excess, worst, bent: body[`wrist${letter}.flexion`] };
}

/** The angle on `circle` of a way from the shoulder (the world). */
function angleOf(way: Vec3, circle: Circle): number {
  return Math.atan2(way.dot(circle.out), way.dot(circle.under)) * DEG;
}

/** The angle the game has the elbow at now, on `circle`. */
function angleNow(arm: Arm, circle: Circle): number {
  return angleOf(arm.elbow.getWorldPosition(new Vec3()).sub(circle.from), circle);
}

/** One arm's swivel as he stands: read as the game has it, then with its elbow pinned at each place in turn, and
 *  put back as it was (its joints' turns and what its solves remember). `eyes` is the sheet's node, at his eyes,
 *  `pole` where the hold would rather its elbow pointed (the world). */
export function swivelOf(model: Model, side: Side, eyes: Node, pole?: Vec3): Swivel {
  const arm = armOf(model, side);
  const circle = circleOf(arm, side, eyes);
  const now = readArm(model, side, angleNow(arm, circle));
  const kept = [arm.shoulder, arm.elbow, arm.hand].map((joint) => joint.quaternion.clone());
  const memory = remembered(arm.shoulder);
  const wrist = arm.hand.getWorldPosition(new Vec3());
  const turn = arm.hand.getWorldQuaternion(kept[0].clone());
  const rather = pole ? angleOf(pole, circle) : undefined;
  const places: SwivelPlace[] = [];
  for (let step = 0; step < STEPS; step++) {
    const angle = -180 + step * STEP_DEG;
    const pinned = circle.under.clone().multiplyScalar(Math.cos(angle / DEG));
    pinned.addScaledVector(circle.out, Math.sin(angle / DEG));
    recall(arm.shoulder, {});
    const goal = { wrist, hand: turn, pole: pinned, keep: PINNED, shoulder: arm.shoulder.position, free: true };
    solveArm(model.joints!, side === 'left', { ...goal, wristW: 0, remember: false });
    places.push(readArm(model, side, angle));
  }
  [arm.shoulder, arm.elbow, arm.hand].forEach((joint, index) => joint.quaternion.copy(kept[index]));
  recall(arm.shoulder, memory);
  model.root.updateMatrixWorld(true);
  return { places, now, rather };
}

/** A place's mark on the map's line: a dot within the ranges, else the tens of degrees past them (9 at the most). */
const markOf = (place: SwivelPlace): string => (
  place.excess <= 0 ? '.' : String(Math.min(9, Math.ceil(place.excess / 10)))
);

/** The runs of places within the ranges, each as its first and last angle (the circle closes on itself). */
export function runsWithin(swivel: Swivel): [number, number][] {
  const within = swivel.places.map((place) => place.excess <= 0);
  if (within.every(Boolean)) return [[-180, 180]];
  const runs: [number, number][] = [];
  const start = within.indexOf(false);
  let open: number | null = null;
  for (let offset = 1; offset <= STEPS; offset++) {
    const index = (start + offset) % STEPS;
    const angle = swivel.places[index].angle;
    if (within[index] && open === null) open = angle;
    if (!within[index] && open !== null) {
      runs.push([open, swivel.places[(index + STEPS - 1) % STEPS].angle]);
      open = null;
    }
  }
  return runs;
}

/** A swivel as a line: the circle from -180 to 165 degrees (how far past the ranges, then which range), the runs
 *  within the ranges and the game's elbow. */
export function swivelLine(label: string, swivel: Swivel): string {
  const marks = `${swivel.places.map(markOf).join('')}] [${swivel.places.map((place) => place.worst).join('')}`;
  const runs = runsWithin(swivel).map(([from, to]) => `${from} to ${to}`).join(', ') || 'none';
  const { now, rather } = swivel;
  const wanted = rather === undefined ? '' : `, rather at ${rather.toFixed(0)}`;
  return `    ${label} [${marks}] within its ranges: ${runs}; his elbow at ${now.angle.toFixed(0)}${wanted} `
    + `(${now.excess.toFixed(0)} past, wrist bent ${now.bent.toFixed(0)})`;
}
