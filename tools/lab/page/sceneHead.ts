// What `lab ruinswake` and `lab chamberwake` read of his head through a cutscene (round 23, Kenneth: "his head turns
// wayyy too much"), off his drawn head and chest, never the game's own numbers:
// - its turn: the angle between his head's forward and his chest's, every frame of the cutscene, the cutscene's
//   clock held a frame further each frame (its shots, poses and look as played), at most `TURN_MOST`, and how fast
//   that forward moves against his chest, at most `TURN_SPEED_MOST` a second (a whip is hundreds);
// - where it looks at each shot: turned toward what the cutscene looks at, at least half of the way his cap allows
//   (`turnsToward`): capped at 25 degrees, a head can't be within 40 degrees of a thing off to his side, as round
//   22's check asked, but it must turn to it, and a head left alone (the old canary) turns to nothing;
// - its roll: his head's sideways tilt against his chest (its right's rise along his chest's up), at most `ROLL_MOST`
//   (round 23: "zero roll/tilt");
// - what he carries (`Model.carried`: a staff, a bow and quiver, a sword and shield) shown in no frame of it, each
//   read as drawn (it and every node over it visible): put away by the pose's weight alone, his staff showed in the
//   cutscene's first and last moments.
import type { Lab } from './lab';
import { Vec3, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';

/** the most his head may turn off his chest's forward (deg: the game's 25 and his own pose's nod and breath) */
export const TURN_MOST = 28;
/** the fastest his head's forward may move against his chest (deg a second: the game's calm turn is 60) */
export const TURN_SPEED_MOST = 90;
/** the most his head may roll against his chest (deg: the game lets its roll go, his breath and sway a little) */
export const ROLL_MOST = 6;
/** a shot's thing within this of his chest's forward needs no turn (deg), and his head may stand this off it */
const NEAR = 8, NEAR_HEAD = 14;
/** the least share of the turn his cap allows toward a thing that his head must take */
const TOWARD = 0.5;
/** the game's cap (deg), for the turn his head can take toward a thing */
const CAP = 25;

/** The angle between two ways (deg). */
const angle = (a: Vec3, b: Vec3): number => (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI;

/** His head's and his chest's forward as drawn, or null with no head. */
function forwards(): { head: Vec3; chest: Vec3; from: Vec3 } | null {
  const joints = G.player.model.joints;
  if (!joints) return null;
  const head = joints.head.getWorldDirection(new Vec3()).normalize();
  const chest = joints.chest.getWorldDirection(new Vec3()).normalize();
  return { head, chest, from: joints.head.getWorldPosition(new Vec3()) };
}

/** How his head looks at `at` (the world): its forward's angle off the way to it, and his chest's (deg). */
export interface LookRead { head: number; chest: number }

/** His head and chest against `at`, or null with no head or nothing looked at. */
export function lookRead(at: Vec3 | null): LookRead | null {
  const now = forwards();
  if (!now || !at) return null;
  const way = at.clone().sub(now.from).normalize();
  return { head: angle(now.head, way), chest: angle(now.chest, way) };
}

/** Whether a head reading `read` turns toward what it's shown: near ahead, it stands near it; further, it takes at
 *  least `TOWARD` of the turn its cap allows. */
export function turnsToward(read: LookRead): boolean {
  if (read.chest <= NEAR) return read.head <= NEAR_HEAD;
  return read.head <= read.chest - TOWARD * Math.min(read.chest, CAP) + 2;
}

/** A look read in words. */
export const lookSaid = (read: LookRead | null): string => read === null ? 'looks at nothing'
  : `${read.head.toFixed(0)} deg off what it shows (his chest ${read.chest.toFixed(0)})`;

/** His head's turn through a cutscene: its widest off his chest (deg), when, its fastest (deg a second), its most
 *  roll (deg) and when, and the frames anything he carries was shown in (the first's time, -1: none). */
export interface HeadTurns {
  most: number;
  mostAt: number;
  fastest: number;
  fastestAt: number;
  roll: number;
  rollAt: number;
  gearShown: number;
  gearFirstAt: number;
  frames: number;
}

/** Whether `node` is drawn: it and every node over it visible. */
function drawn(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (!at.visible) return false;
  }
  return true;
}

/** Whether anything he carries is drawn now. */
const gearDrawn = (): boolean => (G.player.model.carried ?? []).some(drawn);

/** His head's roll against his chest (deg): how far its right rises along his chest's up. */
function rollOf(): number {
  const joints = G.player.model.joints!;
  const right = new Vec3(1, 0, 0).transformDirection(joints.head.matrixWorld).normalize();
  const up = new Vec3(0, 1, 0).transformDirection(joints.chest.matrixWorld).normalize();
  return (Math.asin(Math.min(1, Math.abs(right.dot(up)))) * 180) / Math.PI;
}

/** Every frame of a cutscene from `from` to `to` (s), its clock held a frame further each frame (`hold`), his head
 *  read against his chest. */
/** frames a jump to the read's first moment is given to be posed */
const JUMP_POSED = 2;

/** Track head rotation through a scripted scene. */
export async function headTurns(lab: Lab, hold: (t: number) => void, from: number, to: number): Promise<HeadTurns> {
  const read: HeadTurns = {
    most: 0, mostAt: from, fastest: 0, fastestAt: from, roll: 0, rollAt: from, gearShown: 0, gearFirstAt: -1, frames: 0,
  };
  const step = 1 / 60;
  // (a hold that jumps the cutscene's clock is posed by the moment before it for a frame, as the cutscene's tick runs
  // after his pose: the chamber's first frame was the last check's look up the shaft, read as a whip of 1384 degrees a
  // second, which play, never jumping, has not)
  hold(from);
  await lab.step(JUMP_POSED);
  let last: Vec3 | null = null;
  for (let t = from; t <= to; t += step) {
    hold(t);
    await lab.step(1);
    if (gearDrawn()) {
      if (read.gearFirstAt < 0) read.gearFirstAt = t;
      read.gearShown++;
    }
    const now = forwards();
    if (!now || !G.player.scenePose) {
      last = null;
      continue;
    }
    // (his head's forward in his chest's frame, so his body's own turn is no turn of the head)
    const chest = G.player.model.joints!.chest;
    const local = now.head.clone().transformDirection(chest.matrixWorld.clone().invert()).normalize();
    const off = angle(now.head, now.chest);
    if (off > read.most) {
      read.most = off;
      read.mostAt = t;
    }
    if (last) {
      const speed = angle(local, last) / step;
      if (speed > read.fastest) {
        read.fastest = speed;
        read.fastestAt = t;
      }
    }
    last = local;
    const roll = rollOf();
    if (roll > read.roll) {
      read.roll = roll;
      read.rollAt = t;
    }
    read.frames++;
  }
  return read;
}

/** A head's turns in words. */
export const turnsSaid = (read: HeadTurns): string => `his head at most ${read.most.toFixed(1)} deg off his chest `
  + `(at ${read.mostAt.toFixed(2)} s; at most ${TURN_MOST}), turning at most ${read.fastest.toFixed(0)} deg a second `
  + `(at ${read.fastestAt.toFixed(2)} s; at most ${TURN_SPEED_MOST}), rolled at most ${read.roll.toFixed(1)} deg `
  + `(at ${read.rollAt.toFixed(2)} s; at most ${ROLL_MOST}) over ${read.frames} frames; what he carries shown in `
  + `${read.gearShown} frames${read.gearFirstAt < 0 ? '' : ` (first at ${read.gearFirstAt.toFixed(2)} s)`}`;

/** What's wrong with a head's turns, if anything. */
export function turnsWrong(read: HeadTurns): string[] {
  const wrong: string[] = [];
  if (read.frames < 60) wrong.push(`his head was read in ${read.frames} frames alone`);
  if (read.most > TURN_MOST) wrong.push(`his head turns ${read.most.toFixed(1)} deg off his chest`);
  if (read.fastest > TURN_SPEED_MOST) wrong.push(`his head whips round at ${read.fastest.toFixed(0)} deg a second`);
  if (read.roll > ROLL_MOST) wrong.push(`his head rolls ${read.roll.toFixed(1)} deg against his chest`);
  if (read.gearShown) wrong.push(`what he carries shows in ${read.gearShown} frames of the cutscene`);
  return wrong;
}
