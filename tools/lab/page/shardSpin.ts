// What `lab chamberwake` reads of how fast the stone's shards spin (round 24, Kenneth: "When you interact with the
// stones, they spin way too much, it's way too much spinning, a lot less please"): each shard's turn as drawn, frame
// after frame, through the whole of each trick the stone plays and through the waking's dance, as the angle between
// its turns in two frames (every axis at once, its orbit's own slow spin with it). Read so, the fastest any shard
// turned in a frame and how far the one that turned most went in all are held under limits a slow, gentle turn
// keeps. Round 23's tricks added the game's clock times their weight to a shard's turn, so a trick coming in a
// minute into a game spun them at some 130 rad a second (the canary `spin`, `SHARD_SPIN.old`).
import type { Lab } from './lab';
import { Quat, type Node } from './sceneApi.ts';
import { chunkedSong } from './sceneMotion';
import { feedChamberWake, holdChamberWake } from '../../../src/game/chamberWake';
import { askTrick, SHARDS, trickNow, type Trick } from '../../../src/world/trials/stone';
import { readStoneTurns, stoneTurns, type StoneTurns } from './stoneTurns';

/** the lab's frame (s) */
const FRAME = 1 / 60;
/** the fastest a shard may turn (rad a second): in a trick, its orbit's spin (under 0.4) and the trick's; in the
 *  dance, as it rises off its heap, its righting from how it lay to its orbit's turn too, at most half a turn over
 *  the 1.7 s of its rise, eased in and out (some 2.8 at its fastest; round 23's read 39 to 50 in a frame) */
export const SPIN_MOST = { trick: 1.6, dance: 3.5 } as const;
/** the most turns a shard may make through one trick (4.2 s), and through the dance (13 s) */
export const TURNS_MOST = { trick: 0.75, dance: 2.5 } as const;
/** the stretch of the dance read (s on the song: the beam strikes at 34.0, the shards are home by 48.0) */
const DANCE_READ = { from: 34.0, frames: 840 } as const;
/** the tricks read, each from its first frame to its last */
export const TRICKS_READ = ['spiral', 'greet', 'ring', 'vortex', 'burst', 'orbit'] as const satisfies readonly Trick[];
/** frames a trick asked for is given to come on (one playing ends first) */
const COMES = 900;

/** How a stretch spun: the fastest turn (rad a second), whose and in which frame, and the most turns any shard
 *  made over it. */
export interface SpinRead {
  what: string;
  fastest: number;
  at: number;
  turns: number;
  shard: number;
  frames: number;
  /** the stone's turns over the stretch (each shard's orbit round their middle, the black hole's): `stoneTurns.ts` */
  around: StoneTurns;
}

/** A stretch's read as a line. */
export const spinSaid = (r: SpinRead): string =>
  `${r.what}: fastest ${r.fastest.toFixed(2)} rad/s (shard ${r.shard}, frame ${r.at}), `
  + `at most ${r.turns.toFixed(2)} turns over ${r.frames} frames`;

/** What's wrong with a stretch's read, held to a trick's limits or the dance's, if anything. */
export function spinWrong(r: SpinRead, most: 'trick' | 'dance'): string | null {
  if (r.frames < 10) return `${r.what}: read over ${r.frames} frames alone`;
  if (r.fastest > SPIN_MOST[most]) {
    return `${r.what}: a shard spun at ${r.fastest.toFixed(2)} rad/s, over ${SPIN_MOST[most]}`;
  }
  if (r.turns > TURNS_MOST[most]) {
    return `${r.what}: a shard turned ${r.turns.toFixed(2)} times, over ${TURNS_MOST[most]}`;
  }
  return null;
}

/** Each shard's turn read every frame while `going()` says so (at least one frame), into a read named `what`. */
async function spinWhile(lab: Lab, what: string, shard: (k: number) => Node, going: (n: number) => boolean,
): Promise<SpinRead> {
  const was = Array.from({ length: SHARDS }, (_v, k) => shard(k).quaternion.clone() as Quat);
  const angle = new Array<number>(SHARDS).fill(0);
  let fastest = 0, worst = 0, at = 0, frames = 0;
  const around = stoneTurns();
  while (going(frames)) {
    await lab.step(1);
    frames++;
    readStoneTurns(around, `frame ${frames}`);
    for (let k = 0; k < SHARDS; k++) {
      const now = shard(k).quaternion.clone() as Quat, step = was[k].angleTo(now);
      angle[k] += step;
      was[k] = now;
      if (step / FRAME > fastest) {
        fastest = step / FRAME;
        worst = k;
        at = frames;
      }
    }
  }
  return { what, fastest, at, turns: Math.max(...angle) / (Math.PI * 2), shard: worst, frames, around };
}

/** Each trick asked for and read from its first frame to its last. */
export async function tricksSpin(lab: Lab, shard: (k: number) => Node): Promise<SpinRead[]> {
  const reads: SpinRead[] = [];
  for (const trick of TRICKS_READ) {
    askTrick(trick);
    await lab.step(1);
    await lab.until(() => trickNow?.trick === trick, COMES, `lab: the stone never played its ${trick}`);
    reads.push(await spinWhile(lab, `its ${trick}`, shard, () => trickNow?.trick === trick));
  }
  return reads;
}

/** The waking's dance run on its own clock, fed a song stepped as the browser's, read from the beam to home. */
export async function danceSpin(lab: Lab, shard: (k: number) => Node): Promise<SpinRead> {
  holdChamberWake(DANCE_READ.from);
  await lab.step(4);
  feedChamberWake(chunkedSong(DANCE_READ.from));
  try {
    return await spinWhile(lab, 'the waking\'s dance', shard, (n) => n < DANCE_READ.frames);
  } finally {
    holdChamberWake(null);
    await lab.step(4);
  }
}
