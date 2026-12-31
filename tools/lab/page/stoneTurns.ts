// What `lab trialshots` reads of how fast the Waking Stone's parts go round while he's drawn into it and thrown out
// of it (round 24, Kenneth: "When you get in and out of the magical rock, the rocks around it start spinning wayy too
// quickly"): every frame of each way's shots, each shard's orbit round the shards' middle (seen from above, the
// middle the game draws them round and the camera follows, `SHARD_MIDDLE`: round the stone, or round him as they
// circle him; the middle of where they're drawn moves as a lagging shard bunches with the rest, and read round it a
// shard 1 m out went 26 rad a second for a move of centimetres) and its own spin (the angle between its turns in two
// frames), and the black hole's disc's turn. Each is held to the one cap every turn of the stone's keeps
// (`STONE_TURN.most` in src/world/trials/stone.ts: a turn in 3 s at the fastest), and its speed's change from a frame
// to the next to a smooth ease (`EASE_MOST`), so nothing jumps up to speed as a scene begins or ends.
import type { Node } from './sceneApi.ts';
import { Quat, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { SHARD_MIDDLE } from '../../../src/world/trials/stone';

/** the lab's frame (s) */
const FRAME = 1 / 60;
/** the most a speed may change from one frame to the next (rad a second, a frame): from rest to the cap in a third
 *  of a second at the least, an ease, where a jump to speed in a frame changes it by all of it */
export const EASE_MOST = 0.35;
/** how far over the cap a read may come (a share of it): the game holds a turn to the cap itself, so a read at it
 *  is the cap's, a few parts in a million over it in the floats */
const CAP_SLACK = 1.001;
/** a shard nearer its middle than this (m, seen from above) has no orbit to read: its angle round a middle that moves
 *  as the shards do swings for a small move (one 0.6 m out read 3.8 rad a second as the spiral drew in; their orbits
 *  are 1.8 m out and more, the spiral's 1 m) */
const ORBIT_NEAR = 1;

/** The fastest one kind of turn went over a stretch, and its speed's sharpest change from a frame to the next. */
export interface TurnRead {
  what: string;
  fastest: number;
  fastestAt: string;
  sharpest: number;
  sharpestAt: string;
}

/** A thing's turn the frame before: where it stood (an orbit's, seen from above) or its turn (a spin), and its
 *  speed. */
interface Was { at: { x: number; z: number } | null; turn: Quat | null; speed: number | null }

/** Every kind of turn read over a way's frames. */
export interface StoneTurns {
  reads: Map<string, TurnRead>;
  was: Map<string, Was>;
  frames: number;
}

/** The shown room's nodes whose names start with `name`. */
function named(name: string): Node[] {
  const found: Node[] = [];
  G.arena.shownGroup().traverse((node: Node) => {
    if (node.name.startsWith(name)) found.push(node);
  });
  return found;
}

/** A fresh read. */
export const stoneTurns = (): StoneTurns => ({ reads: new Map(), was: new Map(), frames: 0 });

/** Forget the frame before, after frames stepped and not read (a picture's: `lab.screen` steps its own), so the
 *  next frame's turn isn't read as one frame's: the full `trialshots` read two frames' turn as one at each picture,
 *  twice the cap. */
export function turnsLost(turns: StoneTurns): void {
  turns.was.clear();
}

/** `speed` (rad a second) of thing `key`, a turn of kind `what`, noted at
 * `when`: its fastest and its sharpest change. */
function note(turns: StoneTurns, what: string, key: string, speed: number, when: string): void {
  const read = turns.reads.get(what) ?? { what, fastest: 0, fastestAt: '', sharpest: 0, sharpestAt: '' };
  turns.reads.set(what, read);
  if (speed > read.fastest) {
    read.fastest = speed;
    read.fastestAt = `${key}, ${when}`;
  }
  const was = turns.was.get(key)!;
  if (was.speed !== null && Math.abs(speed - was.speed) > read.sharpest) {
    read.sharpest = Math.abs(speed - was.speed);
    read.sharpestAt = `${key}, ${when}`;
  }
  was.speed = speed;
}

/** The angle between two angles, the short way (rad). */
function apart(one: number, other: number): number {
  const d = Math.abs(one - other) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
}

/** A shard's orbit round the shards' middle, seen from above, this frame: the angle it went round the middle as it
 *  stands now, from where it stood last frame to where it stands (the middle's own move turns nothing). */
function readOrbit(turns: StoneTurns, key: string, at: Vec3, middle: Vec3, when: string): void {
  const was = turns.was.get(key) ?? { at: null, turn: null, speed: null };
  turns.was.set(key, was);
  const x = at.x - middle.x, z = at.z - middle.z;
  const last = was.at;
  was.at = { x: at.x, z: at.z };
  if (Math.hypot(x, z) < ORBIT_NEAR) {
    was.speed = null;
    return;
  }
  const angle = Math.atan2(x, z);
  if (last && Math.hypot(last.x - middle.x, last.z - middle.z) >= ORBIT_NEAR) {
    const wasAngle = Math.atan2(last.x - middle.x, last.z - middle.z);
    note(
      turns,
      "a shard's orbit",
      key,
      apart(angle, wasAngle) / FRAME,
      `${when}, ${Math.hypot(x, z).toFixed(2)} m out`
    );
  } else was.speed = null;
}

/** A thing's own turn in the world this frame. */
function readSpin(turns: StoneTurns, what: string, key: string, node: Node, when: string): void {
  const was = turns.was.get(key) ?? { at: null, turn: null, speed: null };
  turns.was.set(key, was);
  const turn = node.getWorldQuaternion(new Quat());
  if (was.turn) note(turns, what, key, was.turn.angleTo(turn) / FRAME, when);
  was.turn = turn;
}

/** One frame of a way read, `when` naming it. */
export function readStoneTurns(turns: StoneTurns, when: string): void {
  turns.frames++;
  const shards = named('shard ');
  const at = shards.map((shard) => shard.getWorldPosition(new Vec3()));
  const middle = SHARD_MIDDLE;
  shards.forEach((shard, k) => {
    readOrbit(turns, `${shard.name} orbit`, at[k], middle, when);
    readSpin(turns, 'a shard\'s spin', `${shard.name} spin`, shard, when);
  });
  // (not its rim: turned to the eye every frame, it turns as the camera does, 58 rad a second at a cut)
  for (const name of ['black hole whirl']) {
    for (const node of named(name)) readSpin(turns, `the ${name.slice('black hole '.length)}`, name, node, when);
  }
}

/** A read as a line. */
export const turnSaid = (way: string, r: TurnRead): string =>
  `${way}, ${r.what}: fastest ${r.fastest.toFixed(2)} rad/s (${r.fastestAt}), its speed changed `
  + `${r.sharpest.toFixed(2)} rad/s in a frame at the most (${r.sharpestAt})`;

/** What's wrong with a way's reads, held to `most` (rad a second) and the ease. */
export function turnsWrong(way: string, turns: StoneTurns, most: number,
  judged: (what: string) => boolean = () => true): string[] {
  if (turns.frames < 30) return [`${way}: the stone's turns read over ${turns.frames} frames alone`];
  const wrong: string[] = [];
  for (const r of turns.reads.values()) {
    if (!judged(r.what)) continue;
    if (r.fastest > most * CAP_SLACK)
      wrong.push(`${way}: ${r.what} went ${r.fastest.toFixed(2)} rad/s, over ${most} (${r.fastestAt})`);
    if (r.sharpest > EASE_MOST) {
      wrong.push(`${way}: ${r.what} changed speed ${r.sharpest.toFixed(2)} rad/s in a frame, over ${EASE_MOST} `
        + `(${r.sharpestAt})`);
    }
  }
  return wrong;
}
