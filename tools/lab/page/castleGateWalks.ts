// `lab castlecamera`'s walks: W held through Highwarden's gate passages and up to the keep's doors, both ways and to
// either side of the middle. From play: "entering this narrow passage does weird leg motion for the hero". He must keep
// his pace and his line all the way through: a wall beside him is no wall before him; and no joint of his legs may go
// further past its range in the passage than it does on a like run over the lower ward's open ground. `canary` stands
// him a metre to the side, where he walks into the passage's jamb.
import { G } from '../../../src/state';
import type { Frame } from '../../../src/data/castlePlan';
import { fromFrame, inFrame, POSTERN_AT } from '../../../src/data/castlePlan';
import type { Lab, Pictured } from './lab';
import { bodyBreaches } from './range';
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
/** open ground, run over as a passage is; and how much further than there a joint of his may be bent (degrees) */
const OPEN: Frame = { x: 6.5, z: 10, turn: 0 };
const BENDS_AS_THERE = 6;
const LEG_JOINT = /^(hip|knee|ankle)/;
/** where on his way out down the middle he's pictured from before him: past the passage's middle (m) */
const PICTURED = [-1.6, -0.8, 0, 0.8];

/** What a walk came to. */
interface Walk {
  slowest: number; slowestAt: number; off: number; arrived: boolean; pace: number;
  /** the furthest past its range a joint of his legs went at his pace (degrees) */
  bent: Bend;
  pictures: Pictured[];
}

/** A joint past its range, and where he was. */
interface Bend { by: number; joint: string; at: number }

/** The joint of his legs furthest past its range now. */
function worstBend(lab: Lab, at: number): Bend {
  const worst = bodyBreaches(lab.joints).found.find(({ name }) => LEG_JOINT.test(name));
  return { by: worst?.by ?? 0, joint: worst?.name ?? 'none', at };
}

/** W held from `FROM` before `gate` to `TO` past it, `across` its middle, out through it or in; `pictured` on his
 *  way. */
async function walkThrough(lab: Lab, gate: Frame, across: number, outward: boolean, pictured = false): Promise<Walk> {
  const way = outward ? 1 : -1;
  placeAt(inFrame(gate, across, -FROM * way), gate.turn + (outward ? 0 : Math.PI));
  await lab.step(20);
  let [, last] = fromFrame(gate, G.player.pos.x, G.player.pos.z);
  const bent: Bend = { by: 0, joint: 'none', at: 0 };
  const walk: Walk = { slowest: Infinity, slowestAt: 0, off: 0, arrived: false, pace: 0, bent, pictures: [] };
  const toPicture = pictured ? [...PICTURED] : [];
  const speeds: { speed: number; at: number }[] = [];
  for (let frame = 0; frame < FRAMES && !walk.arrived; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    const [left, out] = fromFrame(gate, G.player.pos.x, G.player.pos.z);
    if (frame > STARTING) {
      speeds.push({ speed: (out - last) * way * FPS, at: out * way });
      const bend = worstBend(lab, out * way);
      if (bend.by > walk.bent.by) walk.bent = bend;
    }
    if (toPicture.length && out * way >= toPicture[0]) {
      walk.pictures.push(lab.picture(`in the garden's gate, ${toPicture.shift()} m past its middle`, ['front']));
    }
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

/** Whether he kept neither his pace nor his line, bent his legs as he doesn't in the `open`, or never came through. */
function isFaulty({ slowest, pace, off, arrived, bent }: Walk, open: Walk): boolean {
  return !arrived || bent.by > open.bent.by + BENDS_AS_THERE || slowest < pace * PACE_KEPT || off > LINE_KEPT;
}

/** The walks' lines, those at fault, and him on his way out down the middle. */
export interface GateWalks { lines: string[]; faults: string[]; pictures: Pictured[] }

/** Every walk through the garden's gate, a line each, and those at fault. */
export async function gateWalks(lab: Lab, canary: boolean): Promise<GateWalks> {
  const open = await walkThrough(lab, OPEN, 0, true);
  if (!open.arrived) {
    throw new Error('lab: castlecamera: he never crossed the open ground the passage is compared with');
  }
  const lines = [`over open ground: pace ${open.pace.toFixed(2)} m/s, legs past their range: ${toldOf(open.bent)}`];
  const faults: string[] = [];
  const pictures: Pictured[] = [];
  for (const outward of [true, false]) {
    for (const across of canary ? [INTO_JAMB] : ACROSS) {
      const walk = await walkThrough(lab, POSTERN_AT, across, outward, outward && !across);
      pictures.push(...walk.pictures);
      const { slowest, slowestAt, pace, off, arrived } = walk;
      const line = `the garden's gate, ${outward ? 'out' : 'in'}, ${across} m across: `
        + `${arrived ? 'through' : 'STUCK'}, pace ${pace.toFixed(2)} m/s, `
        + `slowest ${slowest.toFixed(2)} at ${slowestAt.toFixed(1)} m, off his line ${off.toFixed(2)} m, `
        + `legs past their range: ${toldOf(walk.bent)}`;
      lines.push(line);
      if (isFaulty(walk, open)) faults.push(line);
    }
  }
  return { lines, faults, pictures };
}
