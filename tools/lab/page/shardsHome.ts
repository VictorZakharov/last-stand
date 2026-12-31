// What `lab chamberwake` reads of the stone's shards coming home (round 23, Kenneth: "the return to the floating
// orbit blends smoothly over about 1.5 s"): the cutscene run on its own clock, fed a song clock stepped as the
// browser's, from before the dance lets them go to after it has, each shard's place and turn read frame after frame.
// A smooth hand-over has neither jumping: a place's second difference stays a share of its mean step, as the
// towers' does (`sceneMotion.ts`), and a turn's second difference stays a small angle. Round 22's let its spin go at
// once (`DANCE_SPIN.snap`, the canary `home`): each shard's turn jumped by up to a whole half turn in a frame.
import type { Lab } from './lab';
import { Vec3, type Node } from './sceneApi.ts';
import { chunkedSong, JUDDER_MOST } from './sceneMotion';
import { feedChamberWake, holdChamberWake } from '../../../src/game/chamberWake';
import { SHARDS } from '../../../src/world/trials/stone';

/** the stretch read (s on the song: the dance lets its shards go into their orbits by 48.0 s, `DANCE.home` past the
 *  beam's 34.3 s), and the frames read over it */
export const HOME = { from: 46.0, frames: 150 } as const;
/** the most a shard's turn may change its step by in a frame (rad: a fast spin eased down changes by hundredths) */
export const TURN_JUDDER_MOST = 0.12;

/** How the shards came home: the worst place judder (a share of the mean step) and turn judder (rad), and whose. */
export interface HomeRead { judder: number; turn: number; worstShard: number; frames: number }

/** The smallest angle between two (rad). */
const angleApart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** A shard's place and turn as drawn: its world place, its own rotation's three angles. */
interface ShardRead { at: Vec3; turn: [number, number, number] }
const readOf = (node: Node): ShardRead => ({
  at: node.getWorldPosition(new Vec3()), turn: [node.rotation.x, node.rotation.y, node.rotation.z],
});

/** One shard's worst place and turn judder over its reads. */
function judderOf(reads: readonly ShardRead[]): { place: number; turn: number } {
  const steps = reads.slice(1).map((r, i) => r.at.clone().sub(reads[i].at));
  const mean = steps.reduce((sum, s) => sum + s.length(), 0) / steps.length;
  let place = 0, turn = 0;
  for (let i = 1; i < steps.length; i++) place = Math.max(place, steps[i].clone().sub(steps[i - 1]).length());
  for (let i = 2; i < reads.length; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const was = reads[i - 1].turn[axis] - reads[i - 2].turn[axis],
        now = reads[i].turn[axis] - reads[i - 1].turn[axis];
      turn = Math.max(turn, angleApart(now, was));
    }
  }
  return { place: mean > 1e-6 ? place / mean : 0, turn };
}

/** The shards read as they come home, the cutscene fed its song from `HOME.from`; `shard(k)` finds shard k. */
export async function homeRead(lab: Lab, shard: (k: number) => Node): Promise<HomeRead> {
  holdChamberWake(HOME.from);
  await lab.step(4);
  feedChamberWake(chunkedSong(HOME.from));
  const reads: ShardRead[][] = Array.from({ length: SHARDS }, () => []);
  try {
    for (let n = 0; n < HOME.frames; n++) {
      await lab.step(1);
      for (let k = 0; k < SHARDS; k++) reads[k].push(readOf(shard(k)));
    }
  } finally {
    holdChamberWake(null);
  }
  await lab.step(4);
  let judder = 0, turn = 0, worstShard = 0;
  reads.forEach((own, k) => {
    const read = judderOf(own);
    if (read.place + read.turn > judder + turn) worstShard = k;
    judder = Math.max(judder, read.place);
    turn = Math.max(turn, read.turn);
  });
  return { judder, turn, worstShard, frames: HOME.frames };
}

/** What went wrong with the shards coming home (none: smooth). */
export function homeWrong(read: HomeRead): string[] {
  const wrong: string[] = [];
  if (read.judder > JUDDER_MOST)
    wrong.push(`a shard jumps coming home (${(read.judder * 100).toFixed(0)}% of its step)`);
  if (read.turn > TURN_JUDDER_MOST)
    wrong.push(`a shard's spin snaps coming home (${read.turn.toFixed(2)} rad in a frame)`);
  return wrong;
}

/** Summarise the stone shards’ return during the chamber scene. */
export const homeSaid = (read: HomeRead): string =>
  `the shards coming home over ${read.frames} frames from ${HOME.from} s: worst place judder `
  + `${(read.judder * 100).toFixed(0)}% of its step (at most ${JUDDER_MOST * 100}%), worst turn judder `
  + `${read.turn.toFixed(3)} rad a frame (at most ${TURN_JUDDER_MOST}), shard ${read.worstShard}`;
