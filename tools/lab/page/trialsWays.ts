// `lab trials`' ways to the sunken stair round either side of the hall of heroes (Kenneth's round 14: "make sure
// accesible from both sides"): from the grass beside each of the hall's wings the hero walks of himself to the stair's
// stand by the walk's planner (`walkTo`, as a click on it from anywhere sends him), and must come to it, every step
// of his way to the hall's back on his own side of it (never round by the other). `canary` lays a row of stones across
// the west way, which must be found: the walk from the west then goes round by the east, or never comes.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { HALL, TERRACE } from '../../../src/data/village';
import { villageObject } from '../../../src/game/village';
import type { Obstacle } from '../../../src/types';
import { stand } from './houses';

/** frames he may take to walk there (some 20 m at a walk), and a frame between his steps read */
const WALK_FRAMES = 900;
const READ_EVERY = 5;
/** how near the stair's stand he must come (m) */
const ARRIVED = 0.6;
/** how far behind the hall's back wall a step may cross its middle line (m: the court before the stair) */
const BEHIND = 1.0;

/** A way round the hall: its name, where he sets off, and which side of the hall's middle it keeps (-1 west). */
interface Way { name: string; from: readonly [number, number]; side: -1 | 1 }

/** the ways, from the grass beside each wing of the hall, below the terrace's back */
const WAYS: readonly Way[] = [
  { name: 'west', from: [TERRACE.x - HALL.half - 4, -24.5], side: -1 },
  { name: 'east', from: [TERRACE.x + HALL.half + 4, -24.5], side: 1 },
];

/** the canary's stones across the west way, from the hall's west wing to the palisade */
function westBlocked(): Obstacle[] {
  const stones: Obstacle[] = [];
  for (let x = TERRACE.x - HALL.half - 1.2; x > -15; x -= 0.5) stones.push({ x, z: -30, r: 0.45, h: 1 });
  return stones;
}

/** What one walk did: where he ended, how far from the stand, and the steps on the wrong side of the hall. */
interface Walked { off: number; wrongSide: number; frames: number }

/** He walks from `way.from` to the stair's stand of himself; what came of it. */
async function walk(lab: Lab, way: Way, target: readonly [number, number]): Promise<Walked> {
  await stand(lab, way.from, Math.PI);
  G.player.walkTo = new Vec3(target[0], 0, target[1]);
  const hallBack = HALL.wall - BEHIND;
  let wrongSide = 0;
  let frames = 0;
  while (frames < WALK_FRAMES) {
    await lab.step(READ_EVERY);
    frames += READ_EVERY;
    const { x, z } = G.player.pos;
    // (beside the hall or before it, he must keep to his own side of its middle line)
    if (z > hallBack && Math.sign(x - TERRACE.x) !== way.side) wrongSide++;
    if (Math.hypot(x - target[0], z - target[1]) < ARRIVED / 2 || !G.player.walkTo) break;
  }
  const off = Math.hypot(G.player.pos.x - target[0], G.player.pos.z - target[1]);
  G.player.walkTo = null;
  return { off, wrongSide, frames };
}

/** What the ways found: its lines, its problems, and whether the canary was caught. */
export interface WaysChecked { lines: string[]; problems: string[]; caught: boolean }

/** Both ways walked (`canary`: the west way blocked, to be caught). */
export async function waysChecked(lab: Lab, canary: boolean): Promise<WaysChecked> {
  const lines: string[] = [];
  const problems: string[] = [];
  const stair = villageObject('crack');
  if (!stair?.stand) throw new Error('lab: trials: the village has no sunken stair object with a stand');
  // (the canary's stones put into the place's own obstacles and taken out again: the walk's grid is made afresh for
  // a change in what stands, `standingOf` in src/world/walkPath.ts)
  const obstacles = G.arena.obstacles;
  const before = obstacles.length;
  if (canary) obstacles.push(...westBlocked());
  let caught = false;
  try {
    for (const way of WAYS) {
      const walked = await walk(lab, way, stair.stand);
      const came = walked.off < ARRIVED;
      lines.push(`round the hall's ${way.name} side to the sunken stair: ${came ? 'came' : 'never came'} `
        + `(${walked.off.toFixed(2)} m off its stand, ${(walked.frames / 60).toFixed(1)} s), `
        + `${walked.wrongSide} steps on the other side`);
      const failed = !came || walked.wrongSide > 0;
      if (canary && way.side === -1) caught = failed;
      else if (failed) problems.push(`the way round the hall's ${way.name} side doesn't reach the sunken stair`);
    }
  } finally {
    obstacles.length = before;
  }
  return { lines, problems, caught };
}
