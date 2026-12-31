// The relief used by collision is continuous, even on the individual
// stones of the Sunken Stair. A boot needs the actual edges of the steps.
import { LOFT } from '../data/houses/home';
import { CRACK, STAIR } from '../data/sunkenTrials';
import { STEP_RISE, TERRACE } from '../data/village';
import { clamp, smooth } from '../util';
import { paceToStop, stoppingRoom, type Flat, type Footing } from './movement';

function flight(x: number, half: number, start: number, up: number, low: number,
  count: number, run: number, rise: number) {
  const surface = (z: number) => low + rise * clamp(Math.ceil((z - start) * up / run), 0, count);
  return { x, half, start, up, low, count, run, rise, surface };
}

const hall = flight(TERRACE.x, TERRACE.stairHalf, TERRACE.stairFoot, -1, 0,
  Math.round(TERRACE.high / STEP_RISE), (TERRACE.stairFoot - TERRACE.front) * STEP_RISE / TERRACE.high, STEP_RISE);
const ruins = flight(CRACK.x, STAIR.half, CRACK.z - (STAIR.steps - 1) * STAIR.tread, 1,
  -STAIR.steps * STAIR.rise, STAIR.steps, STAIR.tread, STAIR.rise);
const loft = flight((LOFT.stair.x0 + LOFT.stair.x1) / 2, (LOFT.stair.x1 - LOFT.stair.x0) / 2, LOFT.stair.foot,
  -1, 0, LOFT.stair.steps, (LOFT.stair.foot - LOFT.front) / LOFT.stair.steps, LOFT.top / LOFT.stair.steps);

export type Flight = typeof hall;

const outside = [hall, ruins], inside = [loft];

/** Return a staircase only if the path meets its width. Ignore parallel
 * travel beside the rails and paths under the loft. */
export function stairsAhead(pos: Flat, goal: Flat, footing: Footing, room: string | null | undefined, aloft: boolean) {
  if ((room && room !== 'home') || Math.abs(goal.z) < 0.1) return;
  const look = stoppingRoom(Math.abs(goal.z), footing) + 1.25;
  for (const f of room ? inside : outside) {
    const z = (pos.z - f.start) * f.up;
    const past = z - (f.count - 1) * f.run;
    const down = goal.z * f.up < 0;
    const distance = down ? past : -z;
    if (distance > look || (down ? -z : past) > 1.25) continue;
    const x = pos.x + goal.x * Math.max(0, distance) / Math.abs(goal.z);
    if (Math.abs(x - f.x) > f.half) continue;
    if (room && pos.z < LOFT.front && !aloft) continue;
    return f;
  }
}

/** Keep lighter stick input. At full input use the approved double step
 * up, and a shorter, quicker step down. Release the cap on the landing. */
export function paceOnFlight(f: Flight, pos: Flat, goal: Flat, footing: Footing) {
  const down = goal.z * f.up < 0;
  const z = (pos.z - f.start) * f.up;
  const past = z - (f.count - 1) * f.run;
  const distance = down ? past : -z;
  const leaving = down ? -z : past;
  const left = Math.max(distance - 0.48, leaving - 0.32, 0);
  const pace = f.run * (down ? 4.8 : 8);
  const factor = Math.min(1, paceToStop(left, footing, pace) / Math.abs(goal.z));
  goal.x *= factor;
  goal.z *= factor;
  return distance <= 1.45;
}

const ease = (x: number) => smooth(clamp(x, 0, 1));

/** Phase comes from progress between actual risers. A turn or a stop
 * gives the terrain solver back control as the runner loses momentum. */
export function onFlight(f: Flight, pos: Flat, velocity: Flat, facing: number) {
  const down = velocity.z * f.up < 0;
  const dir = down ? -f.up : f.up;
  const z = (pos.z - f.start) * f.up + f.run / 2;
  const along = down ? f.count * f.run - z : z;
  const end = f.count * f.run;
  const pace = f.run * (down ? 4.8 : 8);
  const weight = ease((Math.abs(velocity.z) / pace - 0.12) / 0.74)
    * ease((dir * Math.cos(facing) - 0.72) / 0.24)
    * ease((along + 1.06) / 0.8) * ease((end + 0.92 - along) / 0.78);
  if (weight <= 0) return;
  const s = along / (f.run * (down ? 1 : 2)) + 0.34;
  // Blend the grade into the landings. With an even number of risers
  // the last double step plants right at the crest, so round less there.
  // The foot marks stay fixed on the sharp edge.
  const radius = !down && f.count % 2 === 0 ? 0.5 : 1;
  const ramp = (x: number) => x <= -radius ? 0 : x >= radius ? x : (x + radius) ** 2 / (4 * radius);
  const y = f.low + (ramp(z / f.run) - ramp(z / f.run - f.count)) * f.rise;
  return { f, down, dir, s, z: along, y, weight };
}
