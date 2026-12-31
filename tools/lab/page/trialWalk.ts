// `lab trialfight`'s walk measure: a guardian (a Stone Sentinel, the Deepstone Guardian) walking at a hero standing far
// across the island (kept there: moved each frame, the world pushed him back and the foe reached him and stood),
// its ankles read frame by frame as its model poses them (`models/deepstone.ts`, the leg IK planting its feet). Two
// numbers judge it: how far a planted foot slides in a frame (a foot that skates), and an ankle's largest move in a
// frame against the body's (a foot that jumps: the old walk snapped its cycle to sixths and lurched its pace, from
// play "glitching"). Its canary brings the snapping back (`GUARDIAN_WALK.snap`), which must be caught. A frame its
// leg IK was off (the foe out of the camera's view, `Enemy.seenNear`) and the one after are left out: the IK plants
// its feet afresh as it comes back on, a step of 60 cm in a frame no player sees; the walk must be seen most of it.
// A frame in an action (a slam as it reaches him) is left out too: what's read is the walk.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import type { Enemy } from '../../../src/entities/enemy';
import { clipNow, skirtsOf } from './trialWalkClip';

/** a foot is planted while its ankle is within this of the lowest it stood over the walk (m): flat on the floor.
 *  At 4 cm a foot rolling over its heel or onto its toes counted, its ankle moving round the sole that stayed (2 cm a
 *  frame: `lab feet` reads a slip by the sole for that) */
const PLANTED_WITHIN = 0.015;
/** the most a planted foot may slide in a frame (m) */
const SLIDE_MOST = 0.015;
/** an ankle's move in a frame may be at most this many times the body's, and `JUMP_SLACK` m more */
const JUMP_TIMES = 3.5;
const JUMP_SLACK = 0.01;
/** a frame whose body moved more than this many times the walk's middle frame was pushed (by another foe, a prop):
 *  the world's move, not the walk's, left out */
const PUSHED_PAST = 1.6;
/** the least pace that reads as walking (m/s) */
const WALKS_AT = 0.6;
/** frames the walk settles before it's read (set on the lane, its leg IK plants its feet afresh within some 40: read
 *  30 after, both ankles jumped 26 and 40 cm at once), and frames read */
const SETTLE_FRAMES = 60;
const READ_FRAMES = 180;
/** the least share of the read the leg IK must be on for (the foe in view) */
const SEEN_MOST = 0.5;
/** the most a thigh may swing forward of straight down over the walk (degrees): stood in a crouch, the guardians'
 *  swung 68 to 73 (Kenneth's round 16, "knees are going up to high slightly"); stood up, 46 to 56 */
const KNEE_MOST = 58;
/** how far a leg may stand through what hangs over it (m): a plate's thickness reads half under it as it rolls */
const CLIP_MOST = 0.01;
/** how far off its hips the walk's close-up stands (its own units: scaled by the model) */
const HIPS_SHOT = 4;
/** the lab's frame (s) */
const FRAME = 1 / 60;

/** A walk as read: its pace, a planted foot's largest slide in a frame, an ankle's largest move and the body's. */
export interface WalkRead {
  pace: number;
  slide: number;
  jump: number;
  body: number;
  planted: number;
  /** the furthest forward a thigh swung (degrees from straight down) */
  knee: number;
  /** the deepest a leg stood through a tabard and through a tasset over the walk (m), and in how many frames past
   *  `CLIP_MOST` */
  clip: { tabard: number; tasset: number; frames: number; where: string; read: boolean };
  /** the frame its legs stood deepest through what hangs over them, pictured from its side and before it close up
   *  (`pictureAs` given and past `CLIP_MOST`), or its last frame's */
  pictured?: Pictured;
  pushed: number;
  /** frames it was in an action (a slam as it reached him), left out: what's read is its walk */
  acting: number;
  /** the share of the frames its leg IK was on (the foe in view) */
  seen: number;
  /** what it was doing over the read (its actions, or walking), and how far from the hero it began and ended (m) */
  doing: string;
  began: number;
  left: number;
}

/** Where a joint of the foe's model stands in the world this frame. */
function worldOf(foe: Enemy, joint: 'ankleL' | 'ankleR' | 'thighL' | 'thighR' | 'kneeL' | 'kneeR'): Vec3 {
  const node = foe.model.joints?.[joint];
  if (!node) throw new Error(`lab: trialWalk: the ${foe.type} has no ${joint}`);
  return node.getWorldPosition(new Vec3());
}

/** Whether the foe's leg IK is on this frame (its model's `LegIK`, off while it's out of view). */
function legsOn(foe: Enemy): boolean {
  const legs = foe.model.joints?.root.userData.legs as { active: boolean } | undefined;
  if (!legs) throw new Error(`lab: trialWalk: the ${foe.type} has no leg IK`);
  return legs.active;
}

/** Each frame the hero kept whole, and `hold` asked of the foe (the Guardian's attacks held off). */
const keptWhole = (hold?: () => void) => () => {
  G.player.life = G.player.stats.maxLife;
  hold?.();
  return { keys: [] };
};

/** The foe walked at the hero, stood at `goal` (far across the island: it walks round what's between), its ankles
 *  read over `READ_FRAMES`. */
export async function readWalk(lab: Lab, foe: Enemy, goal: Vec3, stand: (at: [number, number]) => Promise<void>,
  hold?: () => void, pictureAs?: string): Promise<WalkRead> {
  let pictured: Pictured | undefined;
  /** its hips close up from either side (the views turn by the hero's facing,
   * and he faces it: his front and back are its sides) */
  const picture = (note: string): Pictured => lab.picture(pictureAs!, ['front', 'back'], [note],
    { at: worldOf(foe, 'thighL').lerp(worldOf(foe, 'thighR'), 0.5), distance: HIPS_SHOT * foe.model.root.scale.x });
  await stand([goal.x, goal.z]);
  const step = keptWhole(hold);
  await lab.step(SETTLE_FRAMES, step);
  const ankles: Vec3[][] = [[], []];
  const bodies: Vec3[] = [];
  const doing = new Set<string>();
  const began = Math.hypot(G.player.pos.x - foe.pos.x, G.player.pos.z - foe.pos.z);
  const seen: boolean[] = [];
  const walking: boolean[] = [];
  const knees: number[] = [];
  const skirts = skirtsOf(foe);
  const clip = { tabard: 0, tasset: 0, frames: 0, where: '', read: skirts !== null };
  for (let frame = 0; frame < READ_FRAMES; frame++) {
    await lab.step(1, step);
    foe.model.root.updateMatrixWorld(true);
    ankles[0].push(worldOf(foe, 'ankleL'));
    ankles[1].push(worldOf(foe, 'ankleR'));
    bodies.push(foe.pos.clone());
    seen.push(legsOn(foe));
    walking.push(!foe.action);
    doing.add(foe.action?.name ?? 'walking');
    if (!foe.action && legsOn(foe)) knees.push(Math.max(thighForward(foe, 'L'), thighForward(foe, 'R')));
    if (foe.action || !skirts) continue;
    const through = clipNow(skirts);
    if (Math.max(through.tabard, through.tasset) > Math.max(clip.tabard, clip.tasset)) {
      clip.where = through.where;
      if (pictureAs && Math.max(through.tabard, through.tasset) > CLIP_MOST) {
        pictured = picture(`its legs deepest through its tabard (${(through.tabard * 100).toFixed(1)} cm) or its `
          + `tasset (${(through.tasset * 100).toFixed(1)} cm) on the walk`);
      }
    }
    clip.tabard = Math.max(clip.tabard, through.tabard);
    clip.tasset = Math.max(clip.tasset, through.tasset);
    if (Math.max(through.tabard, through.tasset) > CLIP_MOST) clip.frames++;
  }
  if (pictureAs && !pictured)
    pictured = picture('the last frame of its walk: its legs clear of its tabards and tassets');
  const knee = Math.max(0, ...knees);
  const left = Math.hypot(G.player.pos.x - foe.pos.x, G.player.pos.z - foe.pos.z);
  return {
    ...judgedWalk(ankles, bodies, seen, walking),
    knee,
    clip,
    pictured,
    doing: [...doing].join(', '),
    began,
    left,
  };
}

/** How far forward of straight down a thigh points, along the foe's facing (degrees). */
function thighForward(foe: Enemy, side: 'L' | 'R'): number {
  const hip = worldOf(foe, side === 'L' ? 'thighL' : 'thighR');
  const knee = worldOf(foe, side === 'L' ? 'kneeL' : 'kneeR');
  const ahead = (knee.x - hip.x) * Math.sin(foe.facing) + (knee.z - hip.z) * Math.cos(foe.facing);
  return Math.atan2(ahead, hip.y - knee.y) * 180 / Math.PI;
}

/** A walk's numbers from its ankles and its body, frame by frame. */
function judgedWalk(ankles: Vec3[][], bodies: Vec3[], seen: boolean[], walking: boolean[]):
  Omit<WalkRead, 'knee' | 'clip' | 'pictured' | 'doing' | 'began' | 'left'> {
  const moves = bodies.slice(1).map((b, i) => Math.hypot(b.x - bodies[i].x, b.z - bodies[i].z));
  const middle = [...moves].sort((a, b) => a - b)[Math.floor(moves.length / 2)];
  const pushedAt = (i: number): boolean => moves[i - 1] > middle * PUSHED_PAST;
  const unseenAt = (i: number): boolean => !seen[i] || !seen[i - 1];
  const actingAt = (i: number): boolean => !walking[i] || !walking[i - 1];
  let slide = 0;
  let jump = 0;
  let body = 0;
  let planted = 0;
  let counted = 0;
  for (const side of ankles) {
    const lowest = Math.min(...side.map((p) => p.y));
    for (let i = 1; i < side.length; i++) {
      if (pushedAt(i) || unseenAt(i) || actingAt(i)) continue;
      const moved = Math.hypot(side[i].x - side[i - 1].x, side[i].z - side[i - 1].z);
      const bodyMoved = Math.hypot(bodies[i].x - bodies[i - 1].x, bodies[i].z - bodies[i - 1].z);
      body = Math.max(body, bodyMoved);
      jump = Math.max(jump, moved - bodyMoved * JUMP_TIMES);
      const down = side[i].y < lowest + PLANTED_WITHIN && side[i - 1].y < lowest + PLANTED_WITHIN;
      counted++;
      if (!down) continue;
      planted++;
      slide = Math.max(slide, moved);
    }
  }
  const first = bodies[0];
  const last = bodies[bodies.length - 1];
  const pace = Math.hypot(last.x - first.x, last.z - first.z) / (FRAME * (bodies.length - 1));
  const pushed = moves.filter((_, i) => pushedAt(i + 1)).length;
  const shown = seen.filter((on) => on).length / seen.length;
  const acting = walking.filter((on) => !on).length;
  return { pace, slide, jump, body, planted: planted / Math.max(1, counted), pushed, acting, seen: shown };
}

/** A walk's line, its problems pushed onto `problems` (`expectFault`: the canary's, which must fail). */
export function walkLine(who: string, read: WalkRead, problems: string[], expectFault = false): string {
  const cm = (m: number): string => (m * 100).toFixed(1);
  const faults: string[] = [];
  if (read.slide > SLIDE_MOST) faults.push(`a planted foot slid ${cm(read.slide)} cm in a frame`);
  if (read.jump > JUMP_SLACK)
    faults.push(`an ankle jumped ${cm(read.jump)} cm past ${JUMP_TIMES} times the body's move`);
  if (read.seen < SEEN_MOST) faults.push(`its legs were seen ${(read.seen * 100).toFixed(0)}% of the read`);
  if (read.pace < WALKS_AT) faults.push(`it hardly walked (${read.pace.toFixed(2)} m/s)`);
  if (!expectFault && read.knee > KNEE_MOST) faults.push(`a thigh swung ${read.knee.toFixed(0)} degrees forward`);
  const clip = read.clip;
  if (clip.frames) {
    faults.push(
      `a leg through its tabard ${cm(clip.tabard)} cm or its tasset ${cm(clip.tasset)} cm, in ${clip.frames} frames`
    );
  }
  const line =
    `${who} walking at ${read.pace.toFixed(2)} m/s: planted ${(read.planted * 100).toFixed(0)}% of ` +
    `the frames, a planted foot slid ${cm(read.slide)} cm a frame at most, an ankle moved ${cm(read.jump)} cm past ` +
    `${JUMP_TIMES} times the body's ${cm(read.body)} cm, ${
      clip.read ? '' : '(its tabards unnamed, unread) '
    }a leg through its tabard ${
      cm(clip.tabard)
    } cm and its ` +
    `tasset ${cm(clip.tasset)} cm at most (${clip.frames} frames past ${cm(CLIP_MOST)}` +
    `${clip.where ? `, the deepest ${clip.where}` : ''}), a thigh ${read.knee.toFixed(0)} degrees forward at most (` +
    `${read.pushed} frames pushed and ${read.acting} acting, left out; seen ${(read.seen * 100).toFixed(0)}%; ` +
    `${read.doing}, ` +
    `${read.began.toFixed(1)} m from him at its start, ${read.left.toFixed(1)} at its end)`;
  if (expectFault) {
    if (faults.length) return `${line}: canary caught (${faults.join('; ')})`;
    problems.push(`canary missed: ${who} walked clean with its cycle snapped`);
    return line;
  }
  for (const fault of faults) problems.push(`${who}: ${fault}`);
  return line;
}
