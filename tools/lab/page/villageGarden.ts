// `lab villagelife --only garden`: the kitchen garden walked as a player walks it (in by its gate, along every path,
// into the shed and out again) by the village's own collision, its fence tried from outside, and pictured.
import { Vec3 } from './sceneApi.ts';
import { BEDS, GARDEN, GATE, SHED } from '../../../src/data/garden';
import { G } from '../../../src/state';
import { resolveWorld } from '../../../src/world/collision';

/** A place of the garden's own (m): across it, and away from the green. */
type Spot = readonly [x: number, z: number];

/** a body's step along its way (m), the steps it's given for a leg, and how near its end it must come (m) */
const STEP = 0.05;
const STEPS = 400;
const ARRIVES = 0.2;

const OUTSIDE: Spot = [GATE.x, -GARDEN.halfZ - 1.5];
const DOOR: Spot = [GATE.x, 0];
const INSIDE: Spot = [SHED.x + 0.4, 0];

/** The ways a gardener takes, each leg to the next. */
const ROUND: readonly (readonly [string, Spot])[] = [
  ['in by the gate', [GATE.x, -GARDEN.halfZ + 0.8]],
  ['to the shed door', DOOR],
  ['into the shed', INSIDE],
  ['out of it', DOOR],
  ['along the beds', [-4.1, 0]],
  ['back', DOOR],
  ['to the compost', [GATE.x, 1.9]],
  ['back to the door', DOOR],
  ['out by the gate', OUTSIDE],
];

/** `from` walked straight at `to`, pushed out of what stands: where it ends up. */
function walked(from: Spot, to: Spot): Spot {
  const body = { x: GARDEN.x + from[0], z: GARDEN.z + from[1] };
  const goal = { x: GARDEN.x + to[0], z: GARDEN.z + to[1] };
  for (let k = 0; k < STEPS; k++) {
    const left = Math.hypot(goal.x - body.x, goal.z - body.z);
    if (left < STEP) break;
    body.x += (goal.x - body.x) / left * STEP;
    body.z += (goal.z - body.z) / left * STEP;
    resolveWorld(body, G.player.radius);
  }
  return [body.x - GARDEN.x, body.z - GARDEN.z];
}

/** What's wrong with how the garden is walked: a way of a gardener's that's shut, a bed or a fence walked through. */
export function gardenWalked(): string[] {
  const problems: string[] = [];
  let at: Spot = OUTSIDE;
  for (const [leg, to] of ROUND) {
    const end = walked(at, to);
    const short = Math.hypot(end[0] - to[0], end[1] - to[1]);
    if (short > ARRIVES) problems.push(`villagelife: garden: a body stops ${short.toFixed(2)} m short ${leg}`);
    at = to;
  }
  for (const bed of BEDS) {
    const [, z] = walked([bed.x, 0], [bed.x, bed.z]);
    if (Math.abs(z) > Math.abs(bed.z) - bed.deep / 2)
      problems.push(`villagelife: garden: the ${bed.crop} are walked over`);
  }
  for (const x of [-4, -1.5, 2.5]) {
    const [, z] = walked([x, -GARDEN.halfZ - 1.2], [x, 0]);
    if (z > -GARDEN.halfZ) problems.push(`villagelife: garden: its fence is walked through at ${x}`);
  }
  return problems;
}

/** The garden's pictures: from where, at what (the village's frame). */
export function gardenViews(): { label: string; eye: Vec3; at: Vec3 }[] {
  const place = (x: number, y: number, z: number): Vec3 => new Vec3(GARDEN.x + x, y, GARDEN.z + z);
  return [
    { label: 'garden from the green', eye: place(-3.4, 2.3, -8.2), at: place(0.4, 0.7, -0.4) },
    { label: 'garden from above', eye: place(-1.2, 8.6, -7.6), at: place(0, 0, 0) },
    { label: 'garden gate', eye: place(GATE.x - 0.5, 1.7, -5.6), at: place(GATE.x + 0.3, 1.1, 0) },
    { label: 'garden beds', eye: place(0.7, 1.9, 0.3), at: place(-3.2, 0.3, -0.3) },
    { label: 'shed', eye: place(-0.9, 1.8, -2.3), at: place(SHED.x, 1.35, 0) },
    { label: 'shed doorway', eye: place(-0.48, 1.37, -2.08), at: place(SHED.x - SHED.halfX, 1, -1.01) },
    { label: 'shed gable', eye: place(7.84, 1.62, 1.93), at: place(SHED.x + SHED.halfX, 1.48, 0) },
    { label: 'shed inside', eye: place(1.2, 1.75, 0.05), at: place(4.5, 1.05, 0) },
    { label: 'garden behind', eye: place(7.2, 2.6, 5.4), at: place(1.8, 0.7, 0.8) },
  ];
}
