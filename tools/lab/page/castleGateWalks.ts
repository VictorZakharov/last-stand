// `lab castlecamera`'s walks: W held through Highwarden's gate passages and up to the keep's doors, both ways and to
// either side of the middle. From play: "entering this narrow passage does weird leg motion for the hero". He must keep
// his pace and his line all the way through: a wall beside him is no wall before him; and no joint of his legs may go
// further past its range in the passage than it does as he comes up to it over open ground. `canary` stands him a metre
// to the side, where he walks into the passage's jamb.
import { G } from '../../../src/state';
import type { Frame } from '../../../src/data/castlePlan';
import { fromFrame, inFrame, POSTERN_AT } from '../../../src/data/castlePlan';
import { breaches, measureBody } from '../../../src/entities/models/anatomy';
import type { Lab } from './lab';
import { placeAt } from './roomsEntered';

/** how far from a passage's middle he starts, and how far past it he's read (m) */
const FROM = 6;
const TO = 4;
/** how far to either side of its middle he's walked (m), and the canary's */
const ACROSS = [-0.5, 0, 0.5];
const INTO_JAMB = 1.25;
/** the frames he's given to get up to his pace, and the most a walk is stepped */
const STARTING = 45;
const FRAMES = 200;
/** the least of his pace he may fall to, and the furthest he may be carried off his line (m) */
const PACE_KEPT = 0.92;
const LINE_KEPT = 0.06;
const FPS = 60;
/** the passage: this far of its middle and nearer (m); how much further than before it a joint may be bent (degrees) */
const PASSAGE = 3;
const BENDS_AS_BEFORE = 6;
const LEG_JOINT = /^(hip|knee|ankle)/;

/** What a walk came to. */
interface Walk {
  slowest: number; slowestAt: number; off: number; arrived: boolean; pace: number;
  /** the furthest past its range a joint of his legs went, before the passage and in it (degrees) */
  bent: Bend; bentIn: Bend;
}

/** A joint past its range, and where he was. */
interface Bend { by: number; joint: string; at: number }

/** The joint of his legs furthest past its range now. */
function worstBend(at: number): Bend {
  const worst: Bend = { by: 0, joint: 'none', at };
  for (const { name, value, min, max } of breaches(measureBody(G.player.model.joints!), 0)) {
    const by = Math.max(min - value, value - max);
    if (!LEG_JOINT.test(name) || by <= worst.by) continue;
    worst.by = by;
    worst.joint = name;
  }
  return worst;
}

/** W held from `FROM` before `gate` to `TO` past it, `across` its middle, out through it or in. */
async function walkThrough(lab: Lab, gate: Frame, across: number, outward: boolean): Promise<Walk> {
  const way = outward ? 1 : -1;
  placeAt(inFrame(gate, across, -FROM * way), gate.turn + (outward ? 0 : Math.PI));
  await lab.step(20);
  let [, last] = fromFrame(gate, G.player.pos.x, G.player.pos.z);
  const none: Bend = { by: 0, joint: 'none', at: 0 };
  const walk: Walk = { slowest: Infinity, slowestAt: 0, off: 0, arrived: false, pace: 0, bent: none, bentIn: none };
  const speeds: { speed: number; at: number }[] = [];
  for (let frame = 0; frame < FRAMES && !walk.arrived; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    const [left, out] = fromFrame(gate, G.player.pos.x, G.player.pos.z);
    if (frame > STARTING) speeds.push({ speed: (out - last) * way * FPS, at: out * way });
    const bend = worstBend(out * way);
    const inPassage = Math.abs(out) < PASSAGE;
    if (inPassage && bend.by > walk.bentIn.by) walk.bentIn = bend;
    if (!inPassage && frame > STARTING / 2 && bend.by > walk.bent.by) walk.bent = bend;
    walk.off = Math.max(walk.off, Math.abs(left - across));
    walk.arrived = out * way >= TO;
    last = out;
  }
  walk.pace = Math.max(...speeds.map(({ speed }) => speed));
  for (const { speed, at } of speeds) {
    if (speed >= walk.slowest) continue;
    walk.slowest = speed;
    walk.slowestAt = at;
  }
  return walk;
}

const toldOf = ({ by, joint, at }: Bend): string => `${joint} ${by.toFixed(0)} at ${at.toFixed(1)} m`;

/** Whether he kept neither his pace nor his line, bent his legs as he doesn't in the open, or never came through. */
function isFaulty({ slowest, pace, off, arrived, bent, bentIn }: Walk): boolean {
  return !arrived || bentIn.by > bent.by + BENDS_AS_BEFORE || slowest < pace * PACE_KEPT || off > LINE_KEPT;
}

/** Every walk through the garden's gate, a line each, and those at fault. */
export async function gateWalks(lab: Lab, canary: boolean): Promise<{ lines: string[]; faults: string[] }> {
  const lines: string[] = [];
  const faults: string[] = [];
  for (const outward of [true, false]) {
    for (const across of canary ? [INTO_JAMB] : ACROSS) {
      const walk = await walkThrough(lab, POSTERN_AT, across, outward);
      const { slowest, slowestAt, pace, off, arrived } = walk;
      const line = `the garden's gate, ${outward ? 'out' : 'in'}, ${across} m across: ${arrived ? 'through' : 'STUCK'}, `
        + `pace ${pace.toFixed(2)} m/s, slowest ${slowest.toFixed(2)} at ${slowestAt.toFixed(1)} m, off his line ${off.toFixed(2)} m, `
        + `legs past their range in it: ${toldOf(walk.bentIn)}, outside it: ${toldOf(walk.bent)}`;
      lines.push(line);
      if (isFaulty(walk)) faults.push(line);
    }
  }
  return { lines, faults };
}
