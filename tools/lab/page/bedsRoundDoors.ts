// `lab tavernloft --parts beds`: every bed of the Ember & Oak's upper floor asked for from where his way to it is the
// longest within reach of a click: from the next room, through the wall between, out by one door and in by the
// other. The Warrior gave up in the second doorway, the bed having come no nearer to him for 4 s.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { setAloft } from '../../../src/world/ground';
import type { Seat } from '../../../src/world/seatKit';
import { SIT_REACH, seatSpotAt } from '../../../src/world/seats';
import { walkPath } from '../../../src/world/walkPath';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { stand } from './houses';
import { watchSeatWalk } from './seatWalk';
import { clearAloft, type Found, nameOf } from './tavernSeats';
import { unposed } from './unposed';

/** how far off a bed he's stood (m, the furthest within a click's reach), and the ways round it tried at each */
const OFF = [1.0, 1.4, 1.8, SIT_REACH - 0.1];
const WAYS = 24;
/** how much longer than straight there a way must be to go round by the doors (m), and the least of the beds with one:
 *  with none, the check reads nothing */
const ROUND = 3;
const LEAST_ROUND = 2;
/** the frames a walk is given: some 11 m at the slowest hero's walk to a seat, and more */
const WALKED_BY = 600;

/** Where he's stood to ask for a bed, and his way from there. */
export interface Start { at: [number, number]; way: number; straight: number }

/** How long the way through `corners` from `at` is (m). */
function lengthOf(at: [number, number], corners: [number, number][]): number {
  let [length, from] = [0, at];
  for (const corner of corners) {
    length += Math.hypot(corner[0] - from[0], corner[1] - from[1]);
    from = corner;
  }
  return length;
}

/** The start with the longest way to `bed` of those round it he can be asked from, or none. */
export function longestWay(bed: Seat): Start | null {
  const { player } = G;
  let longest: Start | null = null;
  for (const off of OFF) {
    for (let turn = 0; turn < WAYS; turn++) {
      const angle = (turn / WAYS) * Math.PI * 2;
      const at: [number, number] = [bed.ax + Math.sin(angle) * off, bed.az + Math.cos(angle) * off];
      if (!clearAloft(...at)) continue;
      const spot = seatSpotAt(bed, bed.ax, bed.az, player.pos.clone().set(at[0], 0, at[1]), player.radius);
      if (!spot) continue;
      const way = lengthOf(at, walkPath(at[0], at[1], spot.fx, spot.fz, player.radius, bed.floor));
      const straight = Math.hypot(spot.fx - at[0], spot.fz - at[1]);
      if (!longest || way > longest.way) longest = { at, way, straight };
    }
  }
  return longest;
}

/** He's asked for `bed` from `start`: what became of his walk, or null where he came to it. */
async function walksTo(lab: Lab, bed: Seat, { at }: Start): Promise<{ missed: string | null; frames: number }> {
  const { player } = G, { sitting } = player;
  await stand(lab, at, 0);
  player.sits = true;
  if (!sitting.useAt(player, bed)) return { missed: 'it takes no click', frames: 0 };
  const walk = watchSeatWalk();
  let frames = 0;
  for (; frames < WALKED_BY; frames++) {
    await lab.step(1);
    walk.look();
    const { phase } = sitting as unknown as { phase: string | null };
    if (phase === 'turn' || phase === 'down') return { missed: null, frames };
    if (phase === null && !sitting.asking) break;
  }
  return { missed: walk.said(), frames };
}

/** Every bed upstairs asked for from where his way to it is the longest: he comes to each. */
export async function bedsRoundDoors(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [] };
  const beds = G.arena.seats.filter((seat) => seat.bed && (seat.floor ?? 0) >= TAVERN_LOFT.top);
  let round = 0;
  await unposed(async () => {
    for (const bed of beds) {
      setAloft(true);
      const start = longestWay(bed);
      if (!start) {
        found.problems.push(`tavernloft: nowhere to ask for the ${nameOf(bed)} from`);
        continue;
      }
      if (start.way > start.straight + ROUND) round++;
      const { missed, frames } = await walksTo(lab, bed, start);
      const from = `from ${start.at.map((v) => v.toFixed(2)).join(', ')}, ${start.way.toFixed(1)} m round`
        + ` for ${start.straight.toFixed(1)} straight`;
      found.lines.push(`${nameOf(bed)} ${from}: ${missed ? 'never there' : 'there'} after ${frames} frames`);
      if (missed) found.problems.push(`tavernloft: he never came to the ${nameOf(bed)} ${from}: ${missed}`);
      G.player.sits = false;
      for (let frame = 0; frame < WALKED_BY && G.player.sitting.asking; frame++) {
        await lab.step(1, () => ({ keys: ['s'] }));
      }
    }
  });
  if (round < LEAST_ROUND) found.problems.push(`tavernloft: ${round} beds asked for round by the doors`);
  return found;
}
