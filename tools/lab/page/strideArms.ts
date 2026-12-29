// Where his arms go as he runs (`lab stride`): each elbow, each wrist and the way what he holds points, in his chest's
// own frame, and whether one jumped from a frame to the next. The joints' turns alone don't say it: his elbow thrown
// over to the other side of his arm in a frame, hand and sword staying put, reads as his shoulder and his hand both
// turning 150 degrees, and so does an arm that only rolls about itself (found on the Warrior's two swords, #1888).
import { Quat, Vec3 } from './sceneApi.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import type { Joints } from '../../../src/entities/models/rig';
import { jumpsIn } from './jumps.ts';

/** An arm's places in the chest's frame (m), and the way what it holds points (a unit way), if it holds anything. */
export interface ArmOver { elbow: Vec3; wrist: Vec3; held?: Vec3 }
/** Both his arms. */
export type ArmsOver = Record<'L' | 'R', ArmOver>;

/** What each hand holds. */
export interface Holds { L?: Node; R?: Node }

/** an elbow or a wrist jumps where it goes at least this far in a frame, and far more than in those round it (m) */
const LEAST = { elbow: 0.08, wrist: 0.12 };
/** and what he holds, turned at least this far in one (deg) */
const HELD_LEAST = 30;
/** how far the canary puts an elbow out of its place for a frame (m), and turns what he holds (deg) */
const PLANTED = { elbow: 0.25, held: 120 };
const NAMES = { L: 'left', R: 'right' } as const;
const DEG = 180 / Math.PI;

const _chest = new Quat(), _held = new Quat();

/** Where his arms are now. */
export function armsOver(joints: Joints, holds: Holds): ArmsOver {
  const scale = joints.chest.getWorldScale(new Vec3()).x;
  joints.chest.getWorldQuaternion(_chest).invert();
  const at = (joint: Node): Vec3 =>
    joints.chest.worldToLocal(joint.getWorldPosition(new Vec3())).multiplyScalar(scale);
  const way = (node: Node): Vec3 =>
    new Vec3(0, 1, 0).applyQuaternion(node.getWorldQuaternion(_held)).applyQuaternion(_chest);
  const arm = (side: 'L' | 'R'): ArmOver => {
    const node = holds[side];
    return { elbow: at(joints[`elbow${side}`]), wrist: at(joints[`hand${side}`]), held: node && way(node) };
  };
  return { L: arm('L'), R: arm('R') };
}

/** The lines a run's report gives his arms, and which jumped. */
export interface Judged { lines: string[]; faults: string[] }

/** The worst jump in `moves` of at least `least`, and the furthest move of all. */
function worstJump(moves: number[], least: number) {
  const [jump] = jumpsIn(moves, least).sort((a, b) => b.moved - a.moved);
  const furthest = Math.max(...moves);
  return { jump, furthest, at: moves.indexOf(furthest) };
}

/** How his arms went through `frames`, in a run named `what`. */
export function judgeArms(what: string, frames: readonly { over: ArmsOver }[]): Judged {
  const lines: string[] = [];
  const faults: string[] = [];
  for (const side of ['L', 'R'] as const) {
    const all = frames.map(({ over }) => over[side]);
    const moves = (part: 'elbow' | 'wrist'): number[] =>
      all.map((arm, i) => (i ? arm[part].distanceTo(all[i - 1][part]) : 0));
    const turns = all.map(({ held }, i) => {
      const before = i ? all[i - 1].held : undefined;
      return held && before ? held.angleTo(before) * DEG : 0;
    });
    const said: string[] = [];
    for (const part of ['elbow', 'wrist'] as const) {
      const { jump, furthest, at } = worstJump(moves(part), LEAST[part]);
      said.push(`${part} ${(furthest * 100).toFixed(1)} cm (at ${at})`);
      if (jump) {
        faults.push(`${what}: his ${NAMES[side]} ${part} jumped ${(jump.moved * 100).toFixed(1)} cm in a frame at `
          + `${jump.index}, ${(jump.round * 100).toFixed(1)} in those round it`);
      }
    }
    if (all.some(({ held }) => held)) {
      const { jump, furthest, at } = worstJump(turns, HELD_LEAST);
      said.push(`what it holds ${furthest.toFixed(1)} deg (at ${at})`);
      if (jump) {
        faults.push(`${what}: what his ${NAMES[side]} hand holds turned ${jump.moved.toFixed(1)} deg in a frame at `
          + `${jump.index}, ${jump.round.toFixed(1)} in those round it`);
      }
    }
    lines.push(`  his ${NAMES[side]} arm on his chest, at most in a frame: ${said.join(', ')}`);
  }
  return { lines, faults };
}

/** The canary: an elbow out of its place in a frame of `frames`, and what a hand holds turned right round in one. What
 *  was missed of them, none if all was caught. */
export function armsCanary(frames: readonly { over: ArmsOver }[]): string[] {
  const middle = stillest(frames);
  const planted = (change: (arm: ArmOver) => ArmOver) => frames.map(({ over }, i) => (
    { over: i === middle ? { ...over, R: change(over.R) } : over }));
  const elbow = planted((arm) => ({ ...arm, elbow: arm.elbow.clone().add(new Vec3(PLANTED.elbow, 0, 0)) }));
  const missed: string[] = [];
  const seen = (all: readonly { over: ArmsOver }[], says: string): boolean =>
    judgeArms('', all).faults.some((fault) => fault.includes(says));
  if (!seen(elbow, 'his right elbow jumped')) missed.push('his right elbow out of its place for a frame');
  if (frames[middle].over.R.held) {
    const turn = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), PLANTED.held / DEG);
    const held = planted((arm) => ({ ...arm, held: arm.held!.clone().applyQuaternion(turn) }));
    if (!seen(held, 'his right hand holds turned')) missed.push('what his right hand holds turned right round');
  }
  return missed;
}

/** The frame his right arm moves least about, well inside the run. */
function stillest(frames: readonly { over: ArmsOver }[]): number {
  let best = 5;
  let least = Infinity;
  for (let i = 5; i < frames.length - 5; i++) {
    const moved = frames[i - 1].over.R.elbow.distanceTo(frames[i].over.R.elbow)
      + frames[i].over.R.elbow.distanceTo(frames[i + 1].over.R.elbow);
    if (moved < least) [best, least] = [i, moved];
  }
  return best;
}

/** A frame's arms for `--frames`: each elbow and wrist (cm in the chest's frame: left, up, ahead), and the way what the
 *  hand holds points (hundredths). */
export function armsListed({ over }: { over: ArmsOver }): string {
  const three = (at: Vec3 | undefined): string =>
    (at ? [at.x, at.y, at.z].map((each) => (each * 100).toFixed(0).padStart(4)).join('') : '   -   -   -');
  const arm = ({ elbow, wrist, held }: ArmOver): string => [elbow, wrist, held].map(three).join(' :');
  return `${arm(over.L)} | ${arm(over.R)}`;
}
